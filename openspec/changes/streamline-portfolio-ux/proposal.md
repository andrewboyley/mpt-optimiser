## Why

Users cannot edit or remove a holding, the proposed trades table is hard to read, and the screen carries about 480 words of copy that do not help anyone rebalance. The app's job is to give actionable trades, so everything else should step aside. Evidence: `/home/andrew/Projects/mpt-work/reviews/ux/REPORT.md`.

## What Changes

- Holdings become a table with inline value edit and a remove action. Remove shows an undo notice and no browser `confirm()`. "Clear all" moves into a toolbar menu.
- The proposed trades become one plain table: action, ticker, amount, estimated fee, weight now to target. A totals row shows sales, purchases, fees and residual cash. One notice states that buys use sale proceeds.
- The trade list can be copied as text and downloaded as CSV.
- After analysis, focus and scroll move to the trades.
- Stale history shows as a tag, not an error.
- Order becomes Holdings, Cash, Analyse, with fees collapsed.
- Remove copy and UI that do not serve the trade task, including the internal release notes, the duplicate HRP table, the per-row dependency notes and the "Analyse" and "Refresh" duplication. Keep detail behind a tooltip.
- Keep every state in a Carbon component. Add no custom widgets.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: Edit and remove holdings from the list.
- `portfolio-rebalancing`: Present trades as one readable table with a clear next action. Show only the information needed to act.

## Impact

Carbon layout and components, trade review and holdings UI, and visible copy. Builds on the Portfolio module (update and remove operations) and the analysis result. It does not change the optimisation, fee maths, storage format or market data, and it adds no trade execution.
