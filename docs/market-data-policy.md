# Market-data alignment and freshness policy

## Any symbol

The app accepts any symbol Yahoo Finance prices daily: shares, ETFs, funds,
crypto, currency pairs, indices and futures. There is no type filter. A chart
is accepted when `meta.symbol` equals the request and `currency` and
`instrumentType` are present; the holding stores the currency, exchange and type
from that metadata when it is added. Quotes in a sub-unit (GBp, ZAc, ILA) are
divided into the major currency inside the adapter. Adjusted close is used when
Yahoo provides it, and plain close, marked unadjusted, otherwise. Currency
decimals come from `Intl`. FX series (`/api/fx`) load and cache like any history
and convert prices into the home currency before returns are computed.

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
defaults to the first wallet's currency (stored as `homeCurrency`). FX series take part in the common-date
intersection.

## Symbol search

`/api/search?q=` proxies Yahoo symbol search (fuzzy, 8 rows, no news) and returns
`symbol`, `name`, `exchange` and `type` per row; search rows carry no currency,
which comes from history metadata when a holding is added. Queries are 1 to 40
characters and carry no portfolio data. Responses are cached on the CDN for one
day per query. If search fails or throttles, a typed symbol is still accepted
and checked when it is added or analysed.

History and FX replies are cached on the CDN for five minutes. Errors are never
cached, and a throttled reply carries `Retry-After`.

## Adjusted and unadjusted prices

Adjusted close is used when present. A symbol with only close is labelled
"unadjusted" in results. Corporate-action events and raw/adjusted differences
are accepted. These checks establish data shape, not independent price
accuracy. Yahoo usage rights and provider reliability remain separate release
concerns.
