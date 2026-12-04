## Why

The portfolio optimiser should be usable from a browser without installing Python, while keeping portfolio records on the user's device and fitting Netlify's Free plan. South African EasyEquities investments give the first release a defined market and fee context, with ETF5IT as the first historical-data reference.

## What Changes

- Build a responsive Svelte and Tailwind frontend using [UI SDK](https://ui-sdk.dev/), with one browser-local portfolio, compatible holdings CSV import/export, and confirmation before replacing or clearing holdings. **BREAKING:** after explicit confirmation, remove the earlier account-specific browser records and start the single portfolio empty.
- Fetch Yahoo Finance prices on user request through a narrow Netlify function and retain validated series in each browser. Target at least three years of adjusted daily history; allow a one-year fallback only with explicit user choice and adequate data.
- Run long-only hierarchical risk parity (HRP) in the browser and recommend fee-aware cash amounts for buys and sells using one `cashToInvest` amount—the value the user plans to invest before planned sale proceeds—and editable fees. Analysis is ZAR-only for this release; do not execute trades.
- Prepare Netlify Free deployment configuration and verify the replacement against legacy behaviour where appropriate. Publishing requires separate approval; any legacy removal requires confirmation of the branch, remote, and file scope, plus a verified pushed preservation branch.

## Capabilities

### New Capabilities

- `local-portfolio`: Manage and exchange one portfolio's holdings and settings locally through an accessible browser workflow.
- `market-data-history`: Retrieve and validate adjusted daily history on demand, with browser-local reuse and visible freshness and coverage.
- `portfolio-rebalancing`: Compute local HRP weights and feasible, fee-aware cash recommendations for the portfolio.

### Modified Capabilities

## Impact

- Adds a Svelte frontend, a small Netlify market-data function, and browser-side storage and calculations. The Python CLI and Streamlit prototype remain available for comparison until a separately approved cutover.
- **Scope addition:** provide `just` recipes, pre-commit.com staged-file checks, and pinned Oxlint/Oxfmt tooling for JS/TS/Svelte while preserving Svelte typecheck/build and existing Python files.
- Yahoo Finance remains the selected source under the project's usage assumption. Its unofficial chart endpoint, instrument coverage, adjustments, and deployment reliability require verification. A local smoke check found a material NPN dividend-adjustment discrepancy; data affected by unresolved adjustment problems must not be treated as verified. No central history database, scheduled fetching, or historical-price CSV import is included.
