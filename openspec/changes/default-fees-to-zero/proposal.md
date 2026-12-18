## Why

A new user cannot analyse until they type four fee values, and many do not know them. Zero is a valid rate, never goes stale and is not an external tariff, so it makes a safe default.

## What Changes

- Buy and sell fee rates and minimums default to 0 for new portfolios and for saved records that lack them.
- Clearing a fee field sets it back to 0.
- Analysis is never blocked by missing fees; the "Enter your buy and sell fee rates" error and the auto-open of the Fees section on missing fees are removed. Range validation stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `portfolio-rebalancing`: Fee-aware trade planning runs with zero fees by default.
- `local-portfolio`: Fee settings default to zero.

## Impact

`src/fees/fee-profile.ts`, `src/portfolio/{holdings,decode,fields}.ts`, `src/components/FeeAssumptions.svelte`, `src/App.svelte`, tests, `README.md`, `docs/fee-schedules.md`. No new dependency.
