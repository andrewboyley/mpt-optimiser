## Why

The app's primary job is to tell investors what to buy or sell to rebalance. The current results lead with target weights, hide details offscreen on mobile, and can price trades using a saved value different from the invalid value visible in the form.

## What Changes

- Lead successful results with proposed trades, estimated fees and residual cash on desktop and mobile.
- Put the allocation comparison after the trade list and use it to explain the effect of the trades.
- Block analysis on invalid visible inputs and take the user to the first input that needs attention.
- When no trade plan is available, say why and show the next available action. Keep allocation-only results clearly labelled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `portfolio-rebalancing`: Present an actionable trade review and require valid visible inputs before requesting it.

## Impact

Carbon review layout, analysis input validation and result states. This change coordinates with the analysis snapshot and fee-profile work. It does not add trade execution or offline price-history import.
