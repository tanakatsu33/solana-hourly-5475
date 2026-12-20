[![make.fun · u-vinzsenzo-hourly-solana-trading-5475075b](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)
[![rank](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b/tanakatsu33/solana-hourly-5475/rank.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)
[![reward](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b/tanakatsu33/solana-hourly-5475/reward.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)

# Fast Confirmed Rotation

Deterministic paper-trading entry for the Hourly Solana Trading Bot Sprint.

- EMA3/8 and positive 3/6-hour returns; first eligible signal after seven consecutive closes.
- Cross-sectional momentum ranking with a volatility penalty; up to four positions, each targeting 24.5% of equity.
- Six-hour rank rotation, fast-trend exits, a 6% trailing-close stop, and a three-bar filled-exit cooldown. Cooldown and minimum-size liquidity are checked before ranking.
- Between bars 48 and 66, fewer than eight filled orders triggers a weakest-holding exit every three bars. Replacements still require positive confirmation; eight trades cannot be guaranteed without executable signals.
- Estimated entry impact limited to 60 bps; zero-depth pools skipped; 300 bps execution slippage limit.
- Missing or gapped data restarts confirmation. No warm-up orders, same-bar sale financing, clock, environment reads, randomness, network, or external runtime code.
- A 20% equity drawdown circuit breaker stops new entries and requests liquidation. Stops cannot guarantee a drawdown ceiling across gaps or rejected fills.

Run with Node 22.18+: `node main.ts`. The vendored SDK handles the bars-replay/v1 stdin/stdout protocol. See RESULTS.md for dev-only validation; historical results do not predict the 72-bar forward score.
