## Why

Fee estimation should work across brokers and run unattended. A broker tariff is an external fact that goes stale without anyone noticing, so the app ships none. It keeps the user's own rates and a shared interface that another profile could use later.

## What Changes

- Keep Standard (user-entered rate and minimum per side) as the only shipped fee profile.
- Put fee estimation behind a shared interface and a registry, so a broker profile can be added later without changing the planner.
- Show estimated fees, projected weights and the remaining gap to target.
- **BREAKING (unreleased):** remove the EasyEquities profile, its wallet choice and its bundled tariff. Saved records that carry those fields still load and keep their Standard values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: Persist the fee settings locally and ignore retired profile fields.
- `portfolio-rebalancing`: Apply the fee schedule to trade recommendations while keeping the allocation target independent of fees.

## Impact

Portfolio persistence, the trade planner, and the fee and results UI. Brokerage logic sits behind the shared fee interface.
