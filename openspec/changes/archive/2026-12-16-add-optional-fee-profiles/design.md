## Context

The planner applies a rate and minimum per side. The [fee investigation](../../../../docs/2026-12-07-easyequities-fees-research.md) showed that a published broker tariff can be modelled, but it also showed that the tariff changes outside the app. The app must run indefinitely without anyone refreshing data, so it ships no broker tariff.

## Goals / Non-Goals

**Goals:** Keep fee estimation substitutable, preserve existing Standard recommendations, and show users the cost and projected outcome of the plan.
**Non-goals:** Any bundled broker tariff, whole shares, fractional rights, offshore products, recurring account charges, FX, order execution, or automated cost-benefit screening.

## Decisions

1. **Compose fee schedules at the application boundary.** Use a shared fee interface that takes the side, gross consideration and currency, and returns a deterministic estimate in the same currency or an explicit reason it cannot price the order. Define rounding at the quote boundary and charge nothing for zero gross consideration. The planner consumes the interface and does not import broker rules. Its buy-sizing search requires gross buy cost plus fees to be nondecreasing as order size rises. A schedule that cannot meet that contract needs a different sizing method before it can be registered. Use objects for schedule behaviour and pure functions for calculations without state.
2. **Ship only user-supplied facts.** Standard uses the rate and minimum the user enters. A future broker profile must bring its own versioned data and an update path that needs no human, or it does not ship.
3. **Keep a registry.** The fee-profile module answers which fields to show, whether an order can be priced and what to label the result. Callers do not test for a specific profile.
4. **Show cost alongside the projected allocation.** Use the fee schedule to size purchases to fit available cash plus net planned sale proceeds. Show current, target and projected weights, remaining gaps and residual cash. Leave the decision about whether an affordable trade is worth its cost to the user.
5. **Persist the settings locally.** Existing records default to Standard. Records that carry retired profile fields load, and the retired fields are ignored.

## Risks / Trade-offs

An estimate can differ from an actual broker quote, so the user's own rates are the source of truth. Higher fees can reduce affordable purchases and leave the portfolio further from target.
