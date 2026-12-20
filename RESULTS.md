# Local validation

Dataset: `solana-bars-1h-01-dev`, seven symbols, 952 hourly bars, re-derived by the kit from 333,907 pool-state samples. Kit: `solana-hourly-5475-kit2`. Node v22.18.0, `grade-local --driver process --worktree`.

| Version | Net PnL (USDC) | Trades | Maximum drawdown | Guardrails |
| --- | ---: | ---: | ---: | --- |
| Original draft | -546.664617 | 96 | 7.9950480% | Met |
| Revised entry | -546.664617 | 96 | 7.9950480% | Met |
| Kit buy-and-hold | -869.338396 | 7 | 10.9183089% | Not met: fewer than 8 trades |

The revised entry loses 322.673779 USDC less than the baseline. Both lose money. Entry fees: 237.208019 USDC; one rejected order. All grades finished without runtime/protocol errors; each bot ran twice with identical action logs, and L1 regrade reproduced byte for byte.

## Review and revision

1. Added an actual-fill-count activity check during bars 48–66. When fewer than eight orders have filled, every third bar requests exit of the weakest holding. Subsequent entries still require momentum confirmation and respect cooldown; rejected orders are not counted.
2. Excluded cooldown-blocked candidates and pools whose minimum-size order exceeds the entry-impact budget before selecting the top group. Restricted entries to that group.

These conditions did not change the dev action log. No parameter sweep or dev-PnL optimisation was performed. The grader's trade metric is reported as-is; the activity check counts filled orders and is not a proof of eight scored trades. Empty signals, unavailable liquidity, gaps, or rejections can still prevent the minimum. The 20% drawdown circuit breaker also cannot guarantee a 25% ceiling under next-open gaps or failed exits.

## Reproduction

With `/home/hatch/workspace/tools/node22/bin` first on PATH, run:

```
node /path/to/kit/cli/makefun.mjs grade-local --kit /path/to/kit --bot . --worktree --driver process
node /path/to/kit/cli/makefun.mjs grade-local --kit /path/to/kit --bot /path/to/kit/baselines/buy-and-hold --worktree --driver process
```

Revised entry action log SHA-256: `c5d735014b98356b8381d5e32adb22a1ac181d9c584789b88d57ba818e8c078f`.

Baseline action log SHA-256: `06d8092d88ea760fd0dc294e1cc1c5a7fbc80113fa548fc9cb0fc32b080517f8`.

The 952-bar dev window is only a sanity check, not the 72-bar forward contest. Process-driver results lack the server image digest and use a different grader Node version; their result hashes are not server result hashes. No transcript bundle was passed to these local grades, so authorship/prize eligibility is not validated here. The worker must handle transcript checks and submission separately.
