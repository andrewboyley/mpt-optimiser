## Why

Wallets and holdings now carry currencies, but the planner still pools everything into one amount. This is change 3 of 3 (`any-symbol-multi-currency`, `align-across-markets`, `per-wallet-planner`) from the confirmed brief. It removes the last single-currency limit.

## What Changes

- **BREAKING** `planTrades` takes holdings with a currency, target weights, wallets, fees per currency, FX rates to the home currency, the home currency, `allowConversion` (default off) and `conversionFeePercent` (default 0).
- Each wallet funds buys only in its own currency; sale proceeds return to the wallet of the same currency. With conversion off the plan gets as close to the targets as each currency's money allows.
- With conversion on, the plan adds conversion rows before the buys, at the latest FX rate, with the conversion fee.
- Fee minimums apply per currency. Amounts are worked in each currency's minor units (JPY has none, KWD has three).
- Plans carry totals per wallet. Sells whose fee is not below their value are still skipped.
- UI: an "Allow currency conversion" toggle (off by default) with a conversion fee % input, conversion rows in the trade table, per-wallet totals, every amount through `formatMoney`. The trade CSV gains a currency column and conversion rows.
- The rule not to claim funds move between broker accounts holds unless conversion is allowed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `portfolio-rebalancing`: per-wallet funding, optional conversion, per-wallet totals, trade table and export.

## Impact

`src/trade-plan.ts`, `src/trade-review.ts`, `src/trade-visuals.ts`, `src/trade-export.ts`, `src/allocation-review.ts`, `src/analysis.ts`, `src/fees/*`, `src/format.ts`, `src/components/Trade*.svelte`, `src/App.svelte`, tests. No new dependency.
