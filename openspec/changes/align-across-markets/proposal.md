## Why

Alignment relies on a hand-kept JSE calendar, which cannot work for crypto, FX or other markets. This is change 2 of 3 (`any-symbol-multi-currency`, `align-across-markets`, `per-wallet-planner`). Prices of any asset in any currency must line up and be compared in one home currency.

## What Changes

- **BREAKING** No trading calendars. Alignment keeps only dates where every asset (and every FX series needed) has a price, and never fills a gap.
- An asset whose largest gap inside the window is over 10 calendar days is rejected, naming the asset and the dates.
- History is stale when the latest common date is more than 4 calendar days before today (UTC). The explicit stale opt-in stays.
- Periods per year are derived from the data (common observations ÷ window years) for risk, charts and Help text, replacing 252.
- Every price series is converted into the home currency with daily FX (`BASEQUOTE=X`) before returns. The home currency defaults to the first wallet's currency and is labelled "Home currency".
- Results label holdings with unadjusted history "unadjusted".
- Removed: the JSE calendar, rule calendar, `date-holidays`, `closedDates`, `ignoredDates`, and the interim "Mixed currencies need the next update" block for analysis. The planner still needs one currency until `per-wallet-planner`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: calendar-free alignment, gap and stale rules, data-derived annualisation, home-currency conversion, unadjusted label.

## Impact

`src/alignment.ts`, `src/risk.ts`, `src/charts-data.ts`, `src/analysis.ts`, `src/market/*` (calendar files deleted), `package.json`, lockfile, `scripts/market-literals.json`, tests, `docs/market-data-policy.md`, Help copy. Removes the `date-holidays` dependency.
