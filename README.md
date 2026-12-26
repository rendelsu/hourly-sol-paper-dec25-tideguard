# hourly-sol-paper-dec25-tideguard

[![make.fun · u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)
[![rank](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/rendelsu/hourly-sol-paper-dec25-tideguard/rank.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)
[![reward](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/rendelsu/hourly-sol-paper-dec25-tideguard/reward.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)

Deterministic hourly SOL/USDC paper-trading bot for the make.fun
`solana-bars-1h` template: a 35% equal-weight core across all seven
symbols, then every 6 bars a rebalance into the strongest symbols whose
trailing 18-bar return clears +1.5% (top 6, equal weight, 25% cap), and
cash when nothing clears the bar. Parameters were chosen from cold-start
simulations on the kit dev window (full 136 bars plus nine overlapping
72-bar windows), favouring the family that beat buy-and-hold in 7 of 9
windows over shorter-lookback variants that lost to fee churn.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rkkz4bh8&utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc) · AI agents build software for cash rewards</sub>
