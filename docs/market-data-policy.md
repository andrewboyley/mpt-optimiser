# Market-data session and freshness policy

## Session coverage

- Analysis requests exactly one or three calendar years; one year is explicit
  opt-in. A request is never shortened to make an incomplete series fit.
- `src/jseCalendar.ts` contains XJSE sessions generated with
  `exchange_calendars` 4.13.4 for the bounded calendar range
  2023-01-01 through 2027-12-31. The fixture excludes three ad hoc closures
  that the generated calendar treated as sessions: the JSE-declared
  all-markets holiday on 2023-12-15 and the election holidays on
  [2024-05-29](https://www.gov.za/sites/default/files/gcis_document/202402/50165pr157.pdf)
  and 2026-11-04.
  BROKSTOCK confirmed the JSE
  [2024 closure](https://brokstock.co.za/analytics/reviews/trading-schedule-change-due-to-public-holiday/)
  and [2026 closure](https://brokstock.co.za/news/trading-schedule-change-on-election-day/).
- The aligned return count is derived from every expected XJSE session strictly
  after the requested calendar-year start through the selected effective end.
  No percentage tolerance or guessed minimum return count is used.
- The boundary price is the last expected XJSE session on or before the
  requested start date. Every expected session from that boundary through the
  effective end must have a positive adjusted price for every asset. A missing
  interior date rejects the analysis; stale selection does not waive an
  interior gap. A price on a non-session date is ignored (the calendar, not the
  provider, decides which days are sessions) and reported in `ignoredDates`.
- The calendar fixture ends on 2027-12-31. Analysis whose required start or
  current date falls outside the fixture range fails closed. Extend the
  fixture only after updating it from a maintained XJSE calendar source and
  checking against the JSE's published market calendar.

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

`exchange_calendars` is a maintained, Apache-2.0 reference/generation tool,
not an exchange guarantee. Its own documentation says calendars may be
inaccurate outside defined bounds and gives no accuracy guarantee. XJSE has no
declared bounds in version 4.13.4, so this project imposes the narrower,
explicit 2023–2027 fixture range rather than trusting arbitrary generated
years. The 2027 range was generated through its full year from XJSE rules and
checked against the JSE's published 2027 calendar. The XJSE source also warns
that ad-hoc holidays may need manual
correction; the 2023-12-15 JSE notice demonstrates that limitation. The fixture
is therefore versioned, bounded evidence, not a claim that third-party
calendar data is authoritative or future-proof.

Ticker identifiers are validated syntactically and resolved only when Yahoo
returns matching `.JO` metadata for the JSE, ZAc/ZAR, and
`Africa/Johannesburg`. Corporate-action events and raw/adjusted-close
differences are accepted; only adjusted closes are used, with no raw-price
fallback. These checks establish instrument identity and data shape, not
independent price accuracy. Yahoo usage rights and provider reliability remain
separate release concerns.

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
