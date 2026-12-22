## Decisions

- **Alignment.** `alignHistory(series, years, { today, allowStale })` takes dated series (asset and FX) and returns common dates, prices, returns and `periodsPerYear`. Dates are the intersection of every series' provider dates inside the window. Window end is the latest common date; start is the end minus `years`; the boundary date is the last common date on or before the start.
- **Gap guard.** For each asset the largest difference between consecutive provider dates inside the window must be at most 10 calendar days; otherwise the error names the asset and the two dates.
- **Stale.** `stale` is true when `today` (UTC, from the clock) minus the end date exceeds 4 days. Stale without opt-in throws `StaleHistoryError`.
- **Periods per year.** `returns count / years`, so about 252 for equities and about 365 for all-crypto. Risk and charts take it as a parameter; no constant remains.
- **Home currency.** `convertToHome(series, fx)` multiplies each price by the FX close for the series currency to home on the same date (`BASEQUOTE=X`, e.g. `USDZAR=X`). Same-currency series need no FX. FX series join the common-date intersection, so they never invent a price. If `BASEQUOTE=X` is unavailable the analysis fails naming the pair (no inversion is attempted without data).
- **Home currency default.** First wallet's currency. A minimal selector in the analysis options sets it, if time allows; otherwise the default only.
- **Unadjusted.** Series carry `unadjusted`; the analysis result lists those tickers and the results show an "unadjusted" tag.
- **Removal.** Calendar, rule calendar, `date-holidays`, `closedDates`, `ignoredDates`, the interim mixed-currency block for analysis.

## Risks

- Dropping dates where any asset lacks a price shrinks the sample when markets keep different holidays; the 10-day gap guard bounds how wrong that can be.
- Daily FX closes and asset closes are not simultaneous across time zones. Accepted: a daily-resolution approximation.
