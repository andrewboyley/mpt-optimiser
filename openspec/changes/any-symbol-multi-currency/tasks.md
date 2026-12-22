## 1. Provider adapter

- [x] 1.1 `/api/history`: any symbol, metadata confirmation, sub-unit normalisation, close fallback, error mapping.
- [x] 1.2 `/api/search`: query to rows, one-day cache headers, errors.
- [x] 1.3 `/api/fx`: pair to series.

## 2. Browser data

- [x] 2.1 Symbol and series rules without a market profile.
- [x] 2.2 History and FX loading with a cache key per full symbol.
- [x] 2.3 Search client.

## 3. Money and portfolio

- [x] 3.1 Currency-aware money formatting.
- [x] 3.2 Holdings with currency; wallets; auto wallets; fees per currency.
- [x] 3.3 Legacy migration (saved record, CSV); `symbol,currency,value` CSV.

## 4. Analysis

- [x] 4.1 Interim mixed-currency block; planner and fees take the currency. (Interim: the analysis block is removed by `align-across-markets` and the planner block by `per-wallet-planner`.)
- [x] 4.2 Alignment takes the interim calendar. (Interim: removed by `align-across-markets`.)

## 5. UI

- [x] 5.1 Add loads the symbol's metadata and stores it; search-as-you-type box.
- [x] 5.2 Wallets list, fees per currency, currency in tables and results.
- [x] 5.3 Generic wording in the page and README.

## 6. Verify

- [x] 6.1 Extend `lint:market`.
- [x] 6.2 Browser suites: wallets, legacy migration, 320px, no external requests; search and add is covered by `tests/ticker-search-e2e.mjs`.
- [x] 6.3 Update docs; run `just verify` and `just browser`.
