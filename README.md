# MPT Optimiser

## Web development

The Svelte web app requires Node.js 22.12 or newer in the 22.x line, or
Node.js 24 or newer, and npm. The Python development requirements install
pre-commit.

```sh
npm ci
python -m pip install -r requirements-dev.txt
pre-commit install
npm run dev
npm run lint
npm run format:check
npm run check
npm run build
```

Install `just` using its official installation instructions. The equivalent
everyday commands are available through `just`:

```sh
just dev
just lint
just format-check
just check
just build
```

Oxlint checks JavaScript and TypeScript; Oxfmt checks JavaScript, TypeScript,
and Svelte (Svelte formatting uses Oxfmt's bundled Prettier backend and the
installed Svelte package). `svelte-check` remains the Svelte/TypeScript
typecheck. The pre-commit.com hooks run lint and format checks only on staged
JS/TS/Svelte files. To check files added by integrations or sibling worktrees,
run `just lint`, `just format-check`, `just check`, and `just build` after
integration. The HRP reference fixture and its optional Python generator are
documented in [`tests/README-hrp.md`](tests/README-hrp.md).

The production build is static and written to `dist/`. The UI SDK Svelte and
core packages are installed for the browser workflow.

## Local portfolio workflow

Run `npm run dev`, then manage one ZAR portfolio in that browser's local
storage. Enter JSE ticker identifiers; Yahoo metadata must confirm the exact
JSE instrument, ZAc/ZAR currency and Johannesburg timezone. A valid ticker does
not imply broker eligibility. Holdings import accepts
`ticker,value` and the legacy ticker-indexed `amount` CSV. Export uses
`ticker,value`. History is requested only for held symbols and cached in that
browser's IndexedDB; refresh is user-initiated, and the one-year analysis
window is an explicit opt-in.

Enter buy/sell fee rates and per-trade minimums yourself before analysis.
Fields start blank because no broker defaults are assumed. Published charges
are documented in
[`docs/2026-12-04-easyequities-fees-scope-research.md`](docs/2026-12-04-easyequities-fees-scope-research.md);
the estimates use only the values entered and may not match published charges
or transaction-level costs. Resulting trades are ZAR estimates for manual
review only; the app has no broker connection, and its `cashToInvest` amount is
the planned investment before net planned sale proceeds.

The market-data endpoint dynamically validates JSE identity and uses Yahoo's
adjusted closes only; corporate actions or differences from raw closes do not
cause fallback or rejection. Yahoo usage rights and adjustment accuracy remain
release concerns documented in
[`docs/2026-12-04-yahoo-netlify-function-policy.md`](docs/2026-12-04-yahoo-netlify-function-policy.md).
The bounded XJSE calendar and explicit stale-data policy are described in
[`docs/market-data-policy.md`](docs/market-data-policy.md). Neither successful
retrieval nor a complete calendar match by itself proves trustworthy returns.

The browser workflow differs from the legacy prototype: it uses adjusted
prices instead of legacy `Close` values, applies fees to proposed trades rather
than subtracting a uniform fee from daily returns, and does not model broker
accounts, withdrawals, FX, or order execution.

## Local verification and release boundaries

```sh
npm run test:unit
npm run test:history
npm run test:rebalance
```

Start Vite with `npm run dev -- --host 127.0.0.1 --port 4179 --strictPort`,
then run `npm run test:portfolio` and `npm run test:playwright` in a separate
terminal.

The rebalance end-to-end check runs local Netlify with test-only synthetic
calendar prices and verifies cache miss/hit, explicit stale use, and request
contents/sizes. It is not a live-provider or production-deployment test. The
Playwright e2e mocks `/api/history` with captured dates and synthetic prices,
checks IndexedDB reuse, and blocks all external requests. See
[`docs/browser-testing.md`](docs/browser-testing.md) for agent-browser
exploration and the separately opted-in live recipe. The
unit history-adapter tests verify malformed tickers are rejected without
calling Yahoo. Run the typecheck and static build as
well; no production deploy is authorized by these local checks.

Publishing requires separate approval.

## Legacy Python archive

The former Python CLI, Streamlit prototype, and notebook are preserved on
[`origin/archive/legacy-python`](https://github.com/andrewboyley/mpt-optimiser/tree/archive/legacy-python)
at commit `601db627c766771a2bcb3b373b1b742c48f4b9e3`.

## Next milestone

The [market-data verification report](docs/market-data-verification.md)
records the initial ETF5IT and NPN checks and the evidence needed for a private
pilot.
