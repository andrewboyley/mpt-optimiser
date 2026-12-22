## Why

Wallets and holdings now carry currencies, but the planner still pools everything into one amount. This is change 3 of 3 (`any-symbol-multi-currency`, `align-across-markets`, `per-wallet-planner`) from the confirmed brief. It removes the last single-currency limit.

## What Changes

- **BREAKING** `planTrades` takes holdings with a currency, target weights, wallets, fees per currency, FX rates to the home currency and the home currency. There is no conversion.
- Each wallet funds buys only in its own currency; sale proceeds stay in the wallet of the same currency. The planner does not plan transfers between wallets.
- When a wallet cannot fund every buy, it is spent on the most underweight holdings first (water-filling), so the plan gets as close to the targets as that money allows. The result does not depend on ticker names or input order.
- Fee rates and minimums apply per currency, in that currency's minor units (JPY has none, KWD has three). A buy whose fee is not below its value is skipped, as sells already are.
- Trades are grouped by wallet, because money cannot move between wallets; the wallet whose trades close the most distance comes first. Within a wallet, each step is the trade that leaves the portfolio closest to the target weights, never spending the wallet below zero. Steps restart at 1 per wallet, shown in one section per wallet and in the CSV `step` column, with one line of help.
- Plans carry totals per wallet, and a short plain note when a currency's money limits its buys.
- Every amount is shown in the currency it is paid or received in, never converted to the home currency. The trade CSV gains a currency column.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `portfolio-rebalancing`: per-wallet funding, allocation within each currency, per-wallet totals, trade table and export.

## Impact

`src/trade-plan.ts`, `src/trade-review.ts`, `src/trade-visuals.ts`, `src/trade-export.ts`, `src/allocation-review.ts`, `src/analysis.ts`, `src/fees/*`, `src/format.ts`, `src/components/Trade*.svelte`, `src/components/HelpTrades.svelte`, tests. No new dependency.
