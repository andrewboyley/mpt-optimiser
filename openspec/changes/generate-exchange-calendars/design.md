## Context

The current alignment code uses a bounded XJSE session table. By moving session resolution outside alignment, the same calculations can use a different exchange calendar without changing how returns are computed.

## Goals / Non-Goals

**Goals:** Resolve sessions by exchange and range, including the preceding session needed for the first return. Keep routine calendar updates independent of application source changes. Preserve existing JSE behavior and prove the same path with a second exchange.

**Non-goals:** Live price retrieval, price verification changes, fee changes, mixed-exchange portfolios, and support for unrecognized exchanges.

## Decisions

1. **Use a maintained calendar source.** Request sessions using a canonical exchange identifier and exchange-local dates. Give alignment the ordered session dates and their coverage, independent of source and cache. Do not use a hand-maintained session list or fall back to weekdays.
2. **Check coverage separately from generation.** A calendar library can emit dates beyond the period for which closures are known. Before accepting a source, establish how deployment, redistribution rights, revision delivery and supported coverage work. The [`exchange_calendars` XJSE implementation](https://github.com/gerrymanoim/exchange_calendars/blob/4.13.4/exchange_calendars/exchange_calendar_xjse.py) can generate candidate dates, but it misses known ad hoc closures. The [JSE annual calendars](https://clientportal.jse.co.za/reports/trading-calendars) and [later notices](https://clientportal.jse.co.za/communication/jse-service-hotlines) provide evidence for corrections; no complete, timely, reusable JSE session feed has been established. If the source needs reviewed corrections, apply them as versioned data independent of application code. Do not use the generator alone to claim reviewed coverage.
3. **Reuse only valid generated coverage.** Identify cached results by exchange and calendar revision. When retrieval fails, accept a cached result only if it remains valid and covers the entire requested window and preceding session. A known correction invalidates conflicting cached dates. Missing calendar coverage blocks calculation; it does not affect portfolio editing or waive any price-verification requirement.
4. **Keep the OpenSpec changes composable.** Add a calendar requirement alongside the existing adjusted-history requirements. The active `verify-market-data` change still governs independent verification and stale-price consent. A market-profile change can supply the configured exchange identifier without changing this contract.

5. **Derive JSE sessions from public holidays and regenerate on a schedule (evidence 2026-12-15).** Weekdays minus the South African public holidays from the MIT-licensed [`holidays`](https://github.com/vacanza/holidays) data reproduce the shipped 1,249 JSE sessions for 2023 to 2027 exactly. `exchange_calendars` XJSE misses three ad hoc closures (2023-12-15, 2024-05-29, 2026-11-04), all presidential public-holiday declarations that the public-holiday data carries. [Nager.Date](https://github.com/nager/Nager.Date) (MIT) is a second, independent public-holiday source, and the JSE client portal lists its calendar notices with scriptable PDFs. Use public holidays as the primary source, cross-check them against a second source and `exchange_calendars`, and fail the build on unexplained disagreement. A scheduled job regenerates the calendar well beyond today and opens a pull request when it changes, so no one edits dates by hand. Analysis needs only past sessions, so a still-unannounced future ad hoc closure cannot affect a result; it only needs the calendar to reach today. Do not copy or redistribute the JSE PDFs, because the JSE terms restrict it; use them only to verify.

## Risks / Trade-offs

Automatic generation does not guarantee future exchange coverage or timely corrections. If no viable source and update path can establish coverage, record the gap before replacing the existing calendar. The app must report the affected exchange and date range rather than silently shorten the window.
