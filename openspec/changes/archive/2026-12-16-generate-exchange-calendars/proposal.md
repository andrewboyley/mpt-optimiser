## Why

The shipped JSE session table ends on 31 December 2027. After that date analysis stops even when price history is available, and the table needs a person to extend it. The app must run indefinitely without supervision.

## What Changes

- Compute trading sessions at runtime for any requested window from weekdays minus the market's public holidays, using a maintained library. No static session list and no coverage end.
- Detect an unannounced closure from the data: a rule session where every instrument has no price is dropped and reported. A session missing for only some instruments stays a data error.
- Keep the rules in the market profile so the same alignment workflow serves a second market.
- **BREAKING (unreleased):** remove the generated `src/jseCalendar.ts` and its coverage-end check.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: Resolve sessions from rules and correct them from price data before aligning observations.

## Impact

Trading-calendar seam, JSE adapter, alignment and the analysis result. No price provider, FX or fee change.
