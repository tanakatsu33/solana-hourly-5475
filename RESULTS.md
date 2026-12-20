# Local validation

Dataset: `solana-bars-1h-01-dev`, seven symbols, 952 hourly bars, re-derived by the kit from 333,907 pool-state samples. Kit: `solana-hourly-5475-kit2`. Node v22.18.0, `grade-local --driver process --worktree`.

| Version | Net PnL (USDC) | Trades | Maximum drawdown | Guardrails |
| --- | ---: | ---: | ---: | --- |
| Original draft | -546.664617 | 96 | 7.9950480% | Met |
| Prior reviewed entry | -546.664617 | 96 | 7.9950480% | Met |
| Lower-churn revision | -506.054285 | 80 | 7.8175775% | Met |
| Kit buy-and-hold | -869.338396 | 7 | 10.9183089% | Not met: fewer than 8 trades |

The lower-churn revision loses 363.284111 USDC less than buy-and-hold and improves net PnL by 40.610332 USDC over the prior reviewed entry. All remain loss-making. Revised fees: 199.428014 USDC (prior: 237.208019); 80 trades (prior: 96); zero rejected orders (prior: one). Turnover costs fell, but the improvement is modest. At 2x fees, revised net PnL is -704.703183 USDC. The single revised grade finished successfully, ran two executions, and its L1 regrade reproduced byte for byte.

## Review and revision

1. Added an actual-fill-count activity check during bars 48–66. When fewer than eight orders have filled, every third bar requests exit of the weakest holding. Subsequent entries still require momentum confirmation and respect cooldown; rejected orders are not counted.
2. Excluded cooldown-blocked candidates and pools whose minimum-size order exceeds the entry-impact budget before selecting the top group. Restricted entries to that group.

Those prior conditions did not change the original dev action log.

Focused adversarial revision: the EMA(3) exit was liable to sell ordinary hourly pullbacks, while six-bar ranking rotation and a three-bar cooldown encouraged churn. Changed only the trailing-stop threshold from 6% to 7%, the exit EMA from EMA(3) to EMA(8), rebalance cadence from six to twelve bars, and sell-fill cooldown from three to six bars. Entry confirmation, four slots at up to 24.5% each, liquidity/impact caps, activity fallback, and the 20% drawdown circuit breaker are unchanged. The seven-observation entry warmup still permits early entry; eight fills remain achievable in 72 bars, not assured. No separate 72-bar grade was run, so forward-window activity and exposure are not verified. The dev guardrails passed and PnL improved, so the revision was retained.

Exactly one revised grade was run; no parameter sweep or dev-PnL optimisation was performed. The grader's trade metric is reported as-is; the activity check counts filled orders and is not a proof of eight scored trades. Empty signals, unavailable liquidity, gaps, or rejections can still prevent the minimum. The 20% drawdown circuit breaker also cannot guarantee a 25% ceiling under next-open gaps or failed exits.

## Reproduction

With `/home/hatch/workspace/tools/node22/bin` first on PATH, run:

```
node /path/to/kit/cli/makefun.mjs grade-local --kit /path/to/kit --bot . --worktree --driver process
node /path/to/kit/cli/makefun.mjs grade-local --kit /path/to/kit --bot /path/to/kit/baselines/buy-and-hold --worktree --driver process
```

Prior reviewed entry action log SHA-256: `c5d735014b98356b8381d5e32adb22a1ac181d9c584789b88d57ba818e8c078f`.

Lower-churn revision action log SHA-256: `b709b26fcadb09d395eed1230a614237f4f9964e3a12fedae647f4587d1c58ad`.

Lower-churn revision result SHA-256: `703558acf44127eece6a1c427ea324604a8b2d2a94890d66e83d3e31dc5d6d2b`.

Baseline action log SHA-256: `06d8092d88ea760fd0dc294e1cc1c5a7fbc80113fa548fc9cb0fc32b080517f8`.

The 952-bar dev window is only a sanity check, not the 72-bar forward contest. Process-driver results lack the server image digest and use a different grader Node version; their result hashes are not server result hashes. No transcript bundle was passed to these local grades, so authorship/prize eligibility is not validated here. The worker must handle transcript checks and submission separately.
