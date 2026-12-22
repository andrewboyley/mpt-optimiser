# Market-data session and freshness policy

## Any symbol

The app accepts any symbol Yahoo Finance prices daily: shares, ETFs, funds,
crypto, currency pairs, indices and futures. There is no type filter. A chart
is accepted when `meta.symbol` equals the request and `currency` and
`instrumentType` are present; the holding stores the currency, exchange and type
from that metadata when it is added. Quotes in a sub-unit (GBp, ZAc, ILA) are
divided into the major currency inside the adapter. Adjusted close is used when
Yahoo provides it, and plain close, marked unadjusted, otherwise. Currency
decimals come from `Intl`. FX series (`/api/fx`) load and cache like any history
but are not used until `align-across-markets`.

Interim, until `align-across-markets`: analysis needs every holding and wallet in
one currency ("Mixed currencies need the next update") and still aligns on the
session calendar below. A lone instrument that does not follow that calendar
(for example crypto) fails closed and names the missing date.

## Session coverage (interim)

- Analysis requests exactly one or three calendar years; one year is explicit
  opt-in. A request is never shortened to make an incomplete series fit.
- Sessions are computed at run time for any date, with no coverage end:
  weekdays minus the South African public holidays from
  [`date-holidays`](https://github.com/commenthol/date-holidays) (ISC code,
  CC-BY-SA-4.0 holiday data; no JSE content is copied). Rules cover Easter-based
  days and Sunday-to-Monday shifts. This reproduces the 1,249 sessions of the
  former 2023–2027 table exactly. 24 and 31 December are shortened but still
  sessions. The JSE rule set lives only in `src/market/calendars/jse.ts`.
- Closures the library does not know yet correct themselves from price data. In
  an analysis of two or more instruments, a rule-derived session that every
  instrument lacks (after all have started and before the latest price) is an
  exchange closure: it is dropped and listed in `closedDates`. A session missing
  for only some instruments stays a per-instrument error and is never filled.
  `adHocClosures` in the adapter holds decrees already known (2026-11-04, a
  local election day,
  [BROKSTOCK](https://brokstock.co.za/news/trading-schedule-change-on-election-day/));
  the 2023-12-15 and
  [2024-05-29](https://www.gov.za/sites/default/files/gcis_document/202402/50165pr157.pdf)
  closures are in the library data.
- Limit: a single-instrument analysis cannot tell a closure from a data gap. It
  fails closed with a message naming the missing session and never infers a
  closure. Also, a closure on the latest completed session shows as a stale
  feed until the next session is priced.
- The aligned return count is derived from every expected XJSE session strictly
  after the requested calendar-year start through the selected effective end.
  No percentage tolerance or guessed minimum return count is used.
- The boundary price is the last expected XJSE session on or before the
  requested start date. Every expected session from that boundary through the
  effective end must have a positive adjusted price for every asset. A missing
  interior date rejects the analysis; stale selection does not waive an
  interior gap. A price on a non-session date is ignored (the calendar, not the
  provider, decides which days are sessions) and reported in `ignoredDates`.

## Completed sessions and provider publication

- Exclude the current Johannesburg local date unconditionally. A same-day
  daily observation may be incomplete; this conservative rule does not assume
  a Yahoo publication schedule.
- “Latest completed exchange session” means the latest XJSE session before
  today's Johannesburg date, from the exchange calendar. A Friday remains a
  valid latest observation over a weekend, and an exchange holiday is not an
  expected missing session.
- There is no provider grace interval: the reviewed Yahoo evidence does not
  establish when a completed daily bar is guaranteed to appear. If any asset
  lacks the latest expected session, ordinary analysis rejects with an
  explicit stale-data message. Only an explicit stale opt-in may anchor the
  full requested window to the latest common observed XJSE session; the
  complete calendar-derived window and boundary are then checked again, and
  the result is marked `stale`.
- This completed-session policy is independent of the cache's 24-hour
  `retrievedAt` revalidation interval. A newly fetched response can still be
  missing a completed session; a cache younger than 24 hours is not proof of
  provider completeness.

## Evidence and limits

The official JSE trading-calendar page publishes market calendars. The JSE
2023, 2025, 2026 and 2027 notices cover all markets including the Equity
Market; the JSE's 2024 public-holiday calendar and December 2024 service notice
provide first-party holiday/closure evidence for that year. In particular, JSE
Service Hotline 169/2023 says 15 December 2023 was an official public holiday
and all JSE markets were closed. The same-day closing schedule notices for
2023 and 2024 distinguish shortened sessions from closed days; an early close
is still an expected daily session.

The public-holiday data is a maintained community source, not an exchange
guarantee. A holiday decreed after the installed library version is absent until
the data self-corrects from prices (above) or the dependency is updated. The
former `exchange_calendars` XJSE table missed three ad hoc closures (2023-12-15,
2024-05-29, 2026-11-04) and was replaced.

Symbols are validated syntactically and accepted only when Yahoo returns
metadata for exactly that symbol. Corporate-action events and raw/adjusted-close
differences are accepted; only adjusted closes are used, with no raw-price
fallback. These checks establish instrument identity and data shape, not
independent price accuracy. Yahoo usage rights and provider reliability remain
separate release concerns.

## Symbol search

`/api/search?q=` proxies Yahoo symbol search (fuzzy, 8 rows, no news) and returns
`symbol`, `name`, `exchange` and `type` per row; search rows carry no currency,
which comes from history metadata when a holding is added. Queries are 1 to 40
characters and carry no portfolio data. Responses are cached on the CDN for one
day per query. If search fails or throttles, a typed symbol is still accepted
and checked when it is added or analysed.

## Sources

- JSE, [Trading Calendars](https://clientportal.jse.co.za/reports/trading-calendars)
- JSE, [Market Notice 511/2022: JSE Markets Calendar 2023](https://clientportal.jse.co.za/Content/JSENoticesandCircularsItems/JSE%20Market%20Notice%2051122%20All%20Markets%20-%20JSE%20Markets%20Calendar%202023.pdf)
- JSE, [Service Hotline 169/2023: Public Holiday Friday, 15 December 2023](https://clientportal.jse.co.za/Content/JSEHotlinesItems/JSE%20Service%20Hotline%2016923%20All%20Markets%20-%20Public%20Holiday%20Friday,%2015%20December%202023.pdf)
- JSE, [Service Hotline 159/2023: December 2023 / January 2024 schedule](https://clientportal.jse.co.za/Content/JSEHotlinesItems/JSE%20Service%20Hotline%2015923%20All%20Markets%20-%20Trading%20Clearing%20and%20Settlement%20Market%20Schedule%20-%20December%202023%20and%20January%202024%20-%20Updated.pdf)
- JSE, [2024 public-holiday calendar](https://group.jse.co.za/media/document/jse-market-calendar/public-holidays) and [Service Hotline 150/2024: December 2024 / January 2025 schedule](https://clientportal.jse.co.za/Content/JSEHotlinesItems/JSE%20Service%20Hotline%2015024%20-%20All%20Markets%20-%20Trading%20Clearing%20and%20Settlement%20Market%20Schedule%20-%20December%202024%20and%20January%202025.pdf)
- JSE, [Market Notice 305/2024: JSE Markets Calendar 2025](https://clientportal.jse.co.za/Content/JSE%20Trading%20Dates%20and%20Calendars%20Items/JSE%20Market%20Notice%2030524%20All%20Markets%20-%20JSE%20Markets%20Calendar%202025.pdf)
- JSE, [Market Notice 380/2025: JSE Markets Calendar 2026](https://clientportal.jse.co.za/Content/JSE%20Trading%20Dates%20and%20Calendars%20Items/JSE%20Market%20Notice%2038025%20All%20Markets%20-%20JSE%20Markets%20Calendar%202026.pdf)
- JSE, [Market Notice 373/2026: JSE Markets Calendar 2027](https://clientportal.jse.co.za/Content/JSENoticesandCircularsItems/JSE%20Market%20Notice%2037326%20All%20Markets%20-%20JSE%20Markets%20Calendar%202027.pdf)
- `exchange_calendars` [v4.13.4 XJSE implementation](https://github.com/gerrymanoim/exchange_calendars/blob/v4.13.4/exchange_calendars/exchange_calendar_xjse.py), [core calendar bounds/accuracy documentation](https://github.com/gerrymanoim/exchange_calendars/blob/v4.13.4/exchange_calendars/exchange_calendar.py), and [PyPI release/license](https://pypi.org/project/exchange_calendars/4.13.4/)
- Existing provider and adjustment limits: `docs/2026-12-04-yahoo-netlify-smoke-npn.md` and `docs/2026-12-04-yahoo-market-data-research.md`.
