## 1. Verify Inputs and Set Up the Web App

- [x] 1.1 Run a Yahoo chart smoke check from local Netlify tooling for representative JSE instruments, including `NPN.JO`. Record actual coverage, units, timestamp and adjustment behaviour, and failures. Check an instrument with known corporate actions against an independent reference. FX is out of scope.
- [x] 1.2 Verify applicable EasyEquities charges and execution conventions without assuming a broker account type. Confirm the supported instrument scope, expected-session rules, minimum common observations, and freshness policy before exposing options in the UI.
- [x] 1.3 Set up a static Svelte/TypeScript build with Tailwind and UI SDK alongside the existing Python entry points, with local development, type-check, and build commands.
- [x] 1.4 Add lean `just` workflows, staged-file hooks using pre-commit.com, and pinned Oxlint/Oxfmt tooling for supported JS/TS/Svelte files; retain Svelte typechecking and document full-project checks after sibling-worktree integration.

## 2. Implement Browser-Local Portfolios

- [x] 2.1 Build accessible holdings, one `cashToInvest` amount (the value the user plans to invest before planned sale proceeds), and fee controls for one local ZAR portfolio; verify reload and require confirmation before destructive changes. On explicit confirmation, delete prior ZAR and TFSA browser records and start empty; if declined, leave them untouched.
- [x] 2.2 Implement whole-file validation and confirmed replacement for current and legacy holdings CSVs in the single portfolio. Support syntax-valid JSE ticker identifiers without account-specific restrictions. Verify current-format export round-trips valid holdings and failed or cancelled imports preserve existing records.

## 3. Implement Market Data and Browser Caching

- [x] 3.1 Define syntax-validated user-entered JSE ticker identifiers, request bounds, deployable rate-limit policy and adjusted-close handling before exposing the on-demand Netlify Yahoo function. Implement strict `.JO` mapping, Yahoo-verified JSE/currency/timezone metadata, rate limiting, normalization, and actionable errors. Verify identity mapping, `ZAc` normalization, null/invalid adjusted rows, corporate actions, raw/adjusted divergence, timeouts, and throttling with fixtures; use adjusted closes only.
- [x] 3.2 Store validated history in IndexedDB by series and format version. Verify no network call on fresh reuse, user-initiated full refresh, preservation after a failed or concurrent refresh, explicit stale-data use, and the in-memory path after storage failure.
- [x] 3.3 Implement session alignment, coverage and gap validation, and the explicit one-year path for ZAR analysis. Verify equal return intervals across assets and errors for unsupported or insufficient series.

## 4. Implement and Verify the Rebalance

- [x] 4.1 Implement browser HRP and compare weights with a pinned Python reference on identical multi-asset input. Check single-asset, tied-distance, and degenerate inputs, and verify fee edits do not alter historical returns.
- [x] 4.2 Implement editable EasyEquities fee estimates and a ZAR trade plan using one `cashToInvest` amount (the value the user plans to invest before planned sale proceeds). Exercise minimums and cent rounding, confirm sells stay within holdings, and verify that `cashToInvest` plus net planned sale proceeds cover every recommended purchase and fee.
- [x] 4.3 Connect portfolio editing, history retrieval and status, optimisation, and result review. Verify a narrow viewport, keyboard operation, readable error and stale-data states, and that outbound requests do not carry portfolio records.

## 5. Verify Deployment Readiness

- [x] 5.1 Run the static build and end-to-end workflow with local Netlify tooling for a cache miss and fresh cache hit. Check request counts and payload sizes, record limits and usage assumptions, and verify there is no scheduled fetch or shared history store.
- [x] 5.3 Smoke the production local Netlify `/api/history` route with malformed deterministic input and verify it rejects before any Yahoo request; replay captured Yahoo session dates with a fixed date and synthetic prices. Keep Playwright coverage offline; live-provider smoke remains opt-in and bounded.
- [x] 5.2 Document local operation, supported inputs and known deviations from the legacy results. Record the separate approval steps for production publishing and for confirming the legacy branch, remote and file scope, then pushing and verifying preservation before any removal.
