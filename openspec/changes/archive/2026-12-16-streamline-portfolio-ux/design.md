## Context

The UX review (`/home/andrew/Projects/mpt-work/reviews/ux/REPORT.md`, HEAD 57029a0) confirmed four owner complaints. The Portfolio module already provides `updateHolding` and `removeHolding`, and the analysis result carries the finished trade review. This change builds the interface on top of them.

## Goals / Non-Goals

**Goals:** edit and remove holdings; one readable trades table; focus on the trades after analysis; far less copy; Carbon components only.
**Non-Goals:** optimisation, fee maths, storage format and market data are unchanged. No trade execution, bulk selection or drag and drop.

## Decisions

- **Holdings:** a Carbon `DataTable` (small). Edit in place with a `NumberInput`: Enter saves, Escape cancels and blur validates. Carbon has no native inline-edit cell, so prefer a row action that opens the input over a custom widget. The remove icon button has an `iconDescription` naming its ticker. Removal shows an undo toast for about eight seconds, held in one place so the Portfolio module stays free of timing.
- **Trades:** a Carbon `DataTable` (small, not expandable) with a `Tag` for the action. Keep it a real table at 320 px, because stacked cards break scanning (sources in the review). Cash impact is derivable and is cut.
- **Units column:** only if the plan already exposes a price per ticker. Otherwise omit it.
- **Copy and CSV:** use the platform clipboard and a `Blob` download. The text for copy and CSV is built in the trade-plan module, so the view stays thin.
- **Copy removal:** delete each item in the review's delete list. Move tariff and rounding detail into a `Toggletip`.
- **Verification:** interactive review with agent-browser, repeatable checks with Playwright. Verify at 1440, 390 and 320 px, plus keyboard.

## Risks / Trade-offs

- Inline edit takes custom wiring in Carbon. Fall back to a row action with a small modal if the wiring grows.
- An undo toast needs a timer, which makes tests timing-sensitive. Test it with a controllable clock.
