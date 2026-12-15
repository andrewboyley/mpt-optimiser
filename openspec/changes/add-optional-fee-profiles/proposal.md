## Why

The optimiser's editable rate-and-minimum model works across brokers but cannot represent all components of EasyEquities' published charges. Users should be able to opt into a broker estimate without losing their Standard settings or changing how the portfolio target is calculated.

## What Changes

- Keep Standard as the default fee profile and let users select an EasyEquities estimate per portfolio. Preserve Standard values when switching profiles.
- Estimate supported EasyEquities ETF trades from a reviewed, versioned tariff. Explain unsupported trades without silently applying another profile.
- Show estimated fees, projected weights, and the remaining gap to target so users can judge what the plan achieves for its cost.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: Persist the selected profile and its inputs locally.
- `portfolio-rebalancing`: Apply the selected profile to trade recommendations while preserving the independent allocation target.

## Impact

Portfolio persistence, the trade planner, and the fee and results UI will change. Brokerage logic will sit behind a shared fee interface. The app-wide object-oriented design audit is separate from this change.
