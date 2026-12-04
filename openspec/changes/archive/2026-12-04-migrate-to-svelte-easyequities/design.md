## Context

`main.py` and `portfolio/portfolio.py` persist ticker/value holdings. `old/ui.py` adds Yahoo-backed price retrieval, Python HRP, and a trade plan, but uses `Close` without establishing its adjustment semantics and subtracts a uniform fee estimate from daily returns. See the [migration research](../../../../docs/2026-12-04-frontend-migration-exploration.md) and [Yahoo research](../../../../docs/2026-12-04-yahoo-market-data-research.md).

An unauthenticated Yahoo chart probe for `ETF5IT.JO` returned 1,248 usable adjusted closes from a five-year request, with 748 usable rows from 4 December 2023 onward. Yahoo reported `ZAc`; the last timestamp had a null close. Adjusted and raw closes matched in the sample and no corporate actions were returned. That verifies technical availability in the probe, not independent adjustment accuracy. Neither tested Yahoo host returned an allow-origin header for a Netlify-style origin. Proceed under the agreed Yahoo-use assumption and verify technical behaviour during implementation.

The subsequent [local Netlify smoke check](../../../../docs/2026-12-04-yahoo-netlify-smoke-npn.md) confirmed the NPN split event against independent sources but found that Yahoo's adjusted close materially under-adjusted a confirmed dividend. The cause and independent total-return accuracy remain unresolved. Yahoo remains the selected source; successful retrieval does not establish trustworthy adjusted history.

## Goals / Non-Goals

**Goals:**

- Deliver an accessible browser workflow for one South African investment portfolio, with local records, on-demand prices, HRP, and cash recommendations.
- Support a three-year adjusted daily lookback by default, with an explicit one-year fallback and visible data provenance.
- Minimise Netlify requests and compute while keeping deployment compatible with the Free plan.

**Non-Goals:**

- Broker login, automatic trading, borrowing, withdrawals, account tracking, or non-ZAR analysis.
- Hosted portfolios, cloud sync, central market-data storage, scheduled refresh, historical-price CSV import, or proxy instruments.
- Publishing to production or removing legacy files under this change's ordinary implementation authorisation.

## Decisions

1. **Static Svelte with local computation.** Use a compatible Svelte 5, Tailwind and UI SDK setup with TypeScript and a static build. Keep holdings, calculations, and fee settings in the browser. Port the HRP calculation rather than shipping a Python runtime or operating a compute backend; use a Python reference fixture to detect numerical or clustering differences.
2. **One portfolio per browser.** Use a single ZAR portfolio without account selection or account-specific eligibility checks. Accept user-entered JSE ticker identifiers after syntax validation and Yahoo metadata confirms the exact `.JO` symbol, JSE exchange, ZAc/ZAR currency, and Johannesburg timezone; this does not imply broker eligibility or independently verified price accuracy. Treat position amounts as current cash values and make their units explicit. Validate a whole CSV before applying it. Support the current `ticker,value` file and the legacy prototype's ticker-indexed `amount` file; export portfolio values in ZAR. If earlier account-specific browser records exist, warn that both holdings, cash and fee settings will be permanently deleted and require explicit confirmation before deleting them and starting an empty portfolio. If declined, leave those records untouched and do not silently merge or replace them.
3. **One narrow Yahoo retrieval function.** On a browser cache miss or user-initiated refresh, request one validated, supported symbol per call with a fixed daily range that covers three years plus alignment margin. Resolve instruments against the supported market rules and verify returned metadata rather than trusting a broad user-supplied URL or query. Use the fixed Yahoo chart host, enforce time and response limits, bound browser concurrency, and use Free-compatible rate limits. Return only normalised market data and its metadata. Use `no-store` for the HTTP response and let the browser own caching explicitly. Report unsupported symbols, throttling, timeouts and malformed data distinctly, without accepting portfolio records or logging holdings, settings, or complete request payloads.
4. **IndexedDB is the history cache.** Store one validated daily series per provider, canonical symbol, and data format version, independent of holdings. Record currency and units, timezone, adjustment, first/last valid observation, and retrieval time. Reuse eligible entries without network traffic; for the first version, revalidate on the next user request after 24 hours and assess observation freshness separately against the relevant exchange schedule. Allow a forced refresh. Replace a series atomically only with usable data, avoiding overwrites by older concurrent responses. Refresh the whole bounded window because splits, distributions and corrections can change older observations. After a failed or incomplete refresh, keep the prior usable entry; offer analysis from stale data only on explicit confirmation and only if it still satisfies the lookback and overlap policy as of its stated date. If storage is unavailable, run with fetched data in memory. A shared cache can be reconsidered if measured ticker overlap, Yahoo throttling, or first-load cost justifies it.
5. **Validate a common return window before HRP.** Use positive finite adjusted closes, unique exchange-local session dates and verified source currency/scale. Divide `ZAc` by 100 before treating it as ZAR. Align prices before calculating simple returns across the same endpoints. Distinguish holidays from gaps on expected sessions; do not fill gaps with synthetic zero returns. A null or absent trailing price can leave the last valid date usable, but the app must disclose the effective date and require stale-data handling if a completed session is missing. Verify three calendar years of aligned coverage against expected sessions, including a boundary observation for the first return; use the same rules for one calendar year only when the user opts in. Define the expected-session coverage and minimum-return checks against the supported calendars during the data spike and verify them with fixtures. Block unsupported, incomplete or degenerate multi-asset inputs with actionable explanations; a single valid asset has weight 100%. A series with an unresolved material adjustment problem must not be treated as validated; the verification approach remains an open decision.
6. **Estimate fees on recommended trades.** Verify applicable EasyEquities cost schedules before setting defaults; do not infer broker account type from the portfolio. Keep buy and sell assumptions editable and apply rounding and minimums at the trade stage. Use one `cashToInvest` amount, the value the user plans to invest before planned sale proceeds. Present gross trade amount, estimated fees, actual cash impact, and residual cash; honour fee-inclusive/exclusive display conventions. Calculate in ZAR and check that rounded buys and applicable fees are covered by `cashToInvest` plus net planned sale proceeds, and that sells do not exceed holdings. Compare legacy workflows, but omit the prototype's daily brokerage-style fee subtraction from historical returns.

## Risks / Trade-offs

- **Unofficial Yahoo endpoint can fail or change** → Contain the parsing in the retrieval function, validate responses with fixtures and a live smoke check, and retain eligible cached data on failure. Yahoo usage remains a planning assumption.
- **Browser cache is per origin and device and may be evicted** → Treat it as replaceable and make cache loss recoverable through re-fetching. Keep holdings separate and exportable.
- **Provider and function see requested symbols on misses** → Send market-data identifiers only; never send amounts, cash, fees, or results.
- **One portfolio does not represent broker account boundaries** → Users must not interpret its combined inputs or recommendations as evidence that funds can move between accounts or that an instrument is eligible for a particular account.
- **Netlify's credit-based Free allowance is team-wide** → Avoid scheduled jobs and shared storage, bound function use and retry behaviour, and document how to inspect team usage. Rate limits reduce bursts but cannot guarantee a global spend cap.
- **Adjusted closes and exchange sessions may be unreliable** → Validate identity, currency, timezone, adjusted-close structure, positive prices and complete shared sessions. Use adjusted closes without raw-price fallback; corporate actions and raw/adjusted divergence alone do not reject an instrument. Show actual windows and freshness; independent price accuracy remains an explicit provider limitation.

## Migration Plan

1. Build and verify the web path alongside the Python entry points using representative and synthetic holdings; validate supported legacy CSV variations.
2. Verify the static build and function with local Netlify tooling. Prepare production configuration and review account-specific plan limits. Obtain separate approval before any production publish.
3. After acceptance, confirm the legacy branch name, remote, and removal scope. Push and verify a preservation branch before deleting any approved files from the working branch. Until then, fall back to the existing Python workflows if the browser replacement is unsuitable.

## Open Questions

- Resolve how to establish trustworthy Yahoo adjusted history in light of the NPN dividend discrepancy, without assuming that a successful response proves adjustment accuracy.
- Define the supported market-data identifiers, request bounds and deployable rate-limit policy before exposing the retrieval function.
- Confirm fee assumptions, calendar sources, and alignment tolerances before finalising the release scope.
