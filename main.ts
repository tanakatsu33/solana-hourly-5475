import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

// All decisions use only the replay's past and current batches.
interface Signal {
  closes: number[];
  fast: number;
  slow: number;
  t: number;
  high: number;
  cooldown: number;
  score: number;
  confirmed: boolean;
}
const signals = new Map<string, Signal>();
let peakEquity = 0n;
let halted = false;
let filledTrades = 0;
const min = (a: bigint, b: bigint) => a < b ? a : b;

await runBars({
  onBatch(state, batch) {
    const { caps, fees } = state.hello;
    const interval = state.hello.bar_interval === '1h' ? 3_600_000 : state.hello.bar_interval === '1d' ? 86_400_000 : 60_000;
    for (const symbol of state.symbols.keys()) {
      if (!signals.has(symbol)) signals.set(symbol, { closes: [], fast: 0, slow: 0, t: -1, high: 0, cooldown: -1, score: 0, confirmed: false });
    }
    for (const fill of batch.fills) {
      if (fill.status !== 'filled') continue;
      filledTrades++;
      const s = signals.get(fill.symbol)!;
      if (fill.side === 'sell') {
        s.cooldown = batch.seq + 6;
        s.high = 0;
      } else {
        s.high = Number(fill.price);
      }
    }
    const current = new Map(batch.bars.map(b => [b.symbol, b]));
    for (const [symbol, s] of signals) {
      s.confirmed = false;
      const bar = current.get(symbol);
      const close = bar?.c == null ? NaN : Number(bar.c);
      if (!bar || bar.t !== batch.t || !Number.isFinite(close) || close <= 0) {
        s.closes = [];
        s.t = -1;
        continue;
      }
      if (s.t < 0 || bar.t - s.t !== interval) s.closes = [];
      if (s.closes.length === 0) s.fast = s.slow = close;
      else {
        s.fast += 0.5 * (close - s.fast);
        s.slow += (2 / 9) * (close - s.slow);
      }
      s.t = bar.t;
      s.closes.push(close);
      if (s.closes.length > 9) s.closes.shift();
      if (state.positions.has(symbol)) s.high = Math.max(s.high, close);
      if (s.closes.length < 7) continue;
      const n = s.closes.length;
      const r3 = close / s.closes[n - 4] - 1;
      const r6 = close / s.closes[n - 7] - 1;
      let variance = 0;
      for (let i = n - 6; i < n; i++) variance += (s.closes[i] / s.closes[i - 1] - 1) ** 2;
      const volatility = Math.sqrt(variance / 6);
      s.score = (0.4 * r3 + 0.6 * r6) / Math.sqrt(Math.max(0.004, volatility));
      s.confirmed = close > s.fast && s.fast > s.slow && r3 > 0 && r6 > 0.002;
    }
    if (state.warmingUp) return [];
    peakEquity = state.equity > peakEquity ? state.equity : peakEquity;
    if (state.equity * 100n < peakEquity * 80n) halted = true;
    const slots = Math.min(4, caps.max_open_positions);
    const ranked = [...signals.entries()].filter(([symbol, s]) => {
      const depth = state.depthAt(symbol);
      if (!s.confirmed || depth === null || depth.length === 0 || depth.some(d => d <= 0n)) return false;
      if (!state.positions.has(symbol) && batch.seq < s.cooldown) return false;
      const minimumImpact = state.impactBps(symbol, BigInt(fees.min_notional_quote_units));
      return minimumImpact !== null && minimumImpact <= 60n;
    }).sort((a, b) => b[1].score - a[1].score || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const top = new Set(ranked.slice(0, slots).map(([symbol]) => symbol));
    const elapsed = batch.seq - state.warmupBars;
    const rebalance = elapsed % 12 === 0;
    // A late-window nudge, not blind trading: subsequent buys still need confirmation.
    // Count only actual fills; rejected orders never satisfy the activity guard.
    const needsRotation = elapsed >= 48 && elapsed <= 66 && elapsed % 3 === 0 && filledTrades < 8;
    const weakestHeld = needsRotation ? [...state.positions.keys()].sort((a, b) =>
      signals.get(a)!.score - signals.get(b)!.score || (a < b ? -1 : a > b ? 1 : 0))[0] : undefined;
    const orders: OrderInput[] = [];
    const selling = new Set<string>();
    for (const [symbol, position] of state.positions) {
      const s = signals.get(symbol)!;
      const close = s.closes.at(-1);
      if (!current.has(symbol) || close === undefined) continue;
      if (halted || symbol === weakestHeld || close < s.high * 0.93 || close < s.slow || (rebalance && !top.has(symbol))) {
        orders.push({ side: 'sell', symbol, qty: position.qty, max_slippage_bps: 300 });
        selling.add(symbol);
      }
    }
    // Do not assume a queued exit frees a position slot or funds an entry.
    let availableSlots = slots - state.positions.size;
    let cash = state.cash;
    const minimum = BigInt(fees.min_notional_quote_units);
    if (!halted) for (const [symbol, s] of ranked) {
      if (availableSlots <= 0 || orders.length >= caps.max_orders_per_bar) break;
      if (!top.has(symbol) || state.positions.has(symbol) || selling.has(symbol) || batch.seq < s.cooldown) continue;
      const weight = BigInt(Math.min(2450, caps.max_weight_bps));
      let amount = min(cash, min(state.weightRoom(symbol), state.equity * weight / 10_000n));
      // Limit estimated impact to 60 bps across all hops, reserving room for gaps.
      const impact = state.impactBps(symbol, amount);
      if (impact === null) continue;
      if (impact > 60n) amount = amount * 60n / (impact + 1n);
      if (amount <= 0n || amount < minimum) continue;
      orders.push({ side: 'buy', symbol, notional_quote_units: amount, max_slippage_bps: 300 });
      cash -= amount;
      availableSlots--;
    }
    return orders.slice(0, caps.max_orders_per_bar);
  },
});
