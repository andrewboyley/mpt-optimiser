## 1. Alignment (S7)

- [ ] 1.1 Common dates, no fill, periods per year.
- [ ] 1.2 10-day gap guard and 4-day stale rule.
- [ ] 1.3 Home-currency conversion with daily FX.

## 2. Analysis (S8)

- [ ] 2.1 Risk and charts use data-derived periods per year.
- [ ] 2.2 Analysis converts to the home currency; remove the interim mixed-currency block.
- [ ] 2.3 Unadjusted label in results.

## 3. Cleanup

- [ ] 3.1 Delete calendars, `date-holidays`, `closedDates`, `ignoredDates`; update `lint:market` allowlist.
- [ ] 3.2 Update `docs/market-data-policy.md` and Help copy.
- [ ] 3.3 Run `just verify` and `just browser`.
