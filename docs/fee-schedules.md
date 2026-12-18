# Fee schedules

Standard is the only shipped schedule. It prices each order from the rate and minimum the user enters, so it has no external data to go stale. Rates and minimums default to 0; enter your own to include costs.

## Adding a schedule

1. Implement the `FeeSchedule` interface in `src/fees/fee-schedule.ts`. Cost plus fees must not fall as order size rises; the buy sizing relies on it.
2. Choose it in `checkPricing` in `src/fees/fee-profile.ts`, with a saved-settings field to pick it.
3. Bring versioned data with an update path that needs no human. A schedule that depends on a manually refreshed tariff does not ship.
