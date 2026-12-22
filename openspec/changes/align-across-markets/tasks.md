## 1. Alignment (S7)

- [x] 1.1 Common dates, no fill, periods per year.
- [x] 1.2 10-day gap guard and 4-day stale rule.
- [x] 1.3 Home-currency conversion with daily FX.

## 2. Analysis (S8)

- [x] 2.1 Risk and charts use data-derived periods per year.
- [x] 2.2 Analysis converts to the home currency; remove the interim mixed-currency block.
- [x] 2.3 Unadjusted label in results.

## 3. Cleanup

- [x] 3.1 Delete calendars, `date-holidays`, `closedDates`, `ignoredDates`; update `lint:market` allowlist.
- [x] 3.2 Update `docs/market-data-policy.md` and Help copy.
- [x] 3.3 Run `just verify` and `just browser`.
