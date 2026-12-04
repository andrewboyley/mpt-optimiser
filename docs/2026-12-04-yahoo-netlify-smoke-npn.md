# Yahoo chart smoke check through local Netlify

Checked 2026-12-04 at approximately 05:36 UTC with Netlify CLI 26.2.0 and Node 26.13.1. A disposable Netlify function, served by `netlify dev --offline`, fetched `https://query1.finance.yahoo.com/v8/finance/chart/<symbol>?range=5y&interval=1d&events=div%2Csplits`. Calls were made to the local `/.netlify/functions/chart` endpoint; the function forwarded Yahoo's status and response. This was a local runtime smoke check, not a deployed-function test.

The selected scope is ZAR-only, so no FX pairs were tested.

## Results

Both `ETF5IT.JO` and `NPN.JO` returned HTTP 200 with Yahoo metadata `currency: ZAc`, exchange `JNB`, and timezone `Africa/Johannesburg` (SAST, UTC+02:00). Yahoo prices are in South African cents: divide by 100 to express them in ZAR.

| Symbol | Timestamp rows | Valid positive close and adjusted close | First valid local date | Last valid local date | Valid rows from 2023-12-04 |
| --- | ---: | ---: | --- | --- | ---: |
| ETF5IT.JO | 1,249 | 1,248 | 2021-12-03 | 2026-12-02 | 748 |
| NPN.JO | 1,249 | 1,248 | 2021-12-03 | 2026-12-02 | 748 |

For both, the last timestamp was 2026-12-03 local date, but its close and adjusted close were null; the last valid daily timestamp was `2026-12-02T07:00:00Z` (09:00 SAST). These counts are not a validation against the JSE calendar, completeness requirements, or a guarantee of current prices. Yahoo's `regularMarketTime` and `regularMarketPrice` metadata should not be substituted for the missing daily bar.

`ETF5IT.JO` had no events in this response, and there was no material difference between the close and adjusted close on any valid row. This comparison cannot independently establish whether distributions or other adjustments were handled correctly.

`NPN.JO` returned four dividend events and two split events.

## Corporate-action comparison

Naspers' [15 September 2025 declaration](https://www.naspers.com/news-insights/regulatory-updates/2025/declaration-and-finalisation-announcement-in-respect-of-the-naspers-share-subdivision) states a 5-for-1 subdivision, with ex-entitlement trading from 1 October 2025 and implementation on 6 October. The independent [JSE market notice 311/2025](https://clientportal.jse.co.za/Content/JSENoticesandCircularsItems/JSE%20Clear%20Market%20Notice%2031125%20EDM%20-%20Treatment%20of%20Naspers%20Limited%20(NPN)%20-%20Corporate%20Action%20-%20Sub-Division%20-%201%20October%202025%20(Ex-Date).pdf) confirms a 5-for-1 subdivision and 1 October ex-date. Yahoo returned a `5:1` split at `2025-10-01T07:00:00Z`, consistent with those references.

Both series were continuous across the split, consistent with Yahoo split-adjusting both its close and adjusted close. The split check does not independently verify either price series.

## 2025 dividend adjustment investigation

The [Naspers dividend finalisation announcement](https://www.naspers.com/news-insights/regulatory-updates/2025/dividend-finalisation-announcement) and the [JSE-hosted SENS announcement](https://senspdf.jse.co.za/documents/SENS_20251125_S513920.pdf) declare a gross dividend of **508 South African cents per listed N ordinary share**, ex-dividend 3 December 2025 and payable 8 December. The event amount Yahoo reported matched the declared dividend.

Yahoo [describes adjusted close](https://help.yahoo.com/kb/finance/adjusted-close-sln28256.html) as adjusted for dividends and splits, using a pre-ex-date factor of `1 - dividend / previous close`. [StockCharts' independent adjustment methodology](https://help.stockcharts.com/data-and-ticker-symbols/data-availability/price-data-adjustments) describes the same calculation. The dividend and previous close must use the same units.

The captured adjusted-close return for the ex-date interval was about **47 basis points lower** than the return calculated from the same snapshot closes using the declared dividend and stated adjustment method. The result is consistent with an under-adjustment in this snapshot. The comparison did not independently verify the closes or NPN’s total return, identify the provider’s internal cause, or determine whether the issue persisted in later snapshots. StockCharts corroborates the calculation method only.

## Failures and limits

Neither request failed at HTTP or function level. Both returned a null trailing daily bar; the NPN adjusted-close discrepancy and its unresolved internal cause are described above. The smoke function was deliberately narrow and disposable; it did not test production validation, timeouts, throttling, caching, deployment, or browser integration. No FX data was requested.
