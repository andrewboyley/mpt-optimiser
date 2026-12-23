## Why

A UX review of the whole app found a first visit that teaches nothing, results that vanish on any edit, a zero-cash wallet that looks broken, errors in the wrong place, copied trades without a wallet, jargon, portfolio actions that read as per-wallet, and an undo notice far from the removed row. The owner decided the layout, out-of-date results, zero-cash hint, home currency, CSV scope, onboarding and wallet naming questions on 2026-12-23.

## What Changes

- Results stay beside the inputs on wide screens and go below on phones, with a sticky "Analyse portfolio" bar on phones. After analysing, the results scroll into view and focus moves to the trades heading.
- An edit no longer clears results. They stay, dimmed, under "Your inputs changed. Analyse again to update." with an "Analyse again" button. This covers cash, fees, holdings, wallets, the analysis window and the measuring currency.
- A wallet with holdings and no cash shows a gentle hint in its card and in its trade group. Analysis still runs.
- A "Measure in" selector in Analyse lists the wallets' currencies, is saved, and feeds the analysis home currency.
- CSV import replaces holdings only, creates missing wallets, leaves cash and fees, and confirms in the same modal as Clear all holdings. It says what it imported.
- While there are no holdings, a short intro: purpose, three steps, link to Help.
- Search down says "Search unavailable"; an unknown symbol is an error on that card's Symbol field; stale prices read "Prices are N days old", with an "Use old prices anyway" button.
- Copied trades and the trade CSV carry the wallet name (the CSV already did); a wallet heading shows whenever the portfolio has several wallets.
- Plain words: "Cash left over", "Amount held", "Measured in", "percentage points".
- Import, Export, Clear all, Add wallet and Expand/Collapse all move into one portfolio toolbar above the wallets. A one-line explanation of wallets sits under the heading.
- The undo notice sits inside the card that lost the row and waits 15 seconds, pausing while hovered or focused.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: import scope and confirmation, measuring currency, empty-state intro, wallet explanation, portfolio toolbar, undo placement.
- `portfolio-rebalancing`: out-of-date results, zero-cash hint, wallet name in output, plain wording, error placement, phone layout.

## Impact

`src/App.svelte`, `src/analysis-lifecycle.ts`, `src/alignment.ts`, `src/trade-export.ts`, `src/trade-review.ts`, `src/trade-visuals.ts`, `src/portfolio/*`, `src/components/*`, `src/style.css`, DESIGN.md, tests. No new dependency and no new request.
