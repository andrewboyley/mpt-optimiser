# Market-data alignment and freshness policy

## Alignment

- No trading calendars. An asset's sessions are the dates the provider returned.
- Analysis requests one or three calendar years; one year is explicit opt-in. A
  request is never shortened to make an incomplete series fit.
- Across assets (and the FX series needed), only dates where every series has a
  price are kept. Returns run from one common date to the next. Gaps are never
  filled.
- The window ends at the latest common date. The boundary price is the last
  common date on or before the window start.
- Gap guard: an asset whose largest gap between consecutive dates inside the
  window is more than 10 calendar days is rejected, naming the asset and both
  dates.
- The current UTC date is excluded: a same-day bar may be incomplete.

## Stale history

- History is stale when the latest common date is more than 4 calendar days
  before today (UTC). Ordinary analysis then stops with a stale error; only the
  explicit stale opt-in runs on it, and the result is marked stale.
- This is independent of the cache's 24-hour `retrievedAt` revalidation.

## Annualisation

Periods per year = common return observations ÷ window years. That gives about
252 for equities and about 365 for all-crypto. Risk, charts and help text use
it; nothing hardcodes 252.

## Home currency

Every price series is multiplied by the daily FX close (`BASEQUOTE=X`, for
example `USDZAR=X`) on the same date before returns are computed, so FX risk is
included and changing the home currency changes the weights. The home currency
defaults to the first wallet's currency. FX series take part in the common-date
intersection.

## Adjusted and unadjusted prices

Adjusted close is used when present. A symbol with only close is labelled
"unadjusted" in results. Corporate-action events and raw/adjusted differences
are accepted. These checks establish data shape, not independent price
accuracy. Yahoo usage rights and provider reliability remain separate release
concerns.
