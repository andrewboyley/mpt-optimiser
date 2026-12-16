## 1. Fee schedules

- [x] 1.1 Define the shared fee-estimation interface and adapt Standard without changing its current trade recommendations.
- [x] 1.2 Add the fee-profile registry so callers ask the module which fields apply and whether an order can be priced. Ship Standard only.

## 2. Connect the fees to the portfolio workflow

- [x] 2.1 Persist the fee settings. Load legacy records that carry retired profile fields, ignore those fields and keep the Standard values.
- [x] 2.2 Apply the fee schedule to actual order sizes. Verify fees and funding after buy resizing and rounding, and confirm target weights are unchanged by fees.
- [x] 2.3 Show estimated fees, residual cash, current and projected weights and remaining gaps to the target.

## 3. Verify and document

- [x] 3.1 Run the relevant unit, browser and repository checks. Verify persistence, affordability, projected allocations and unchanged defaults. Document how a future profile must supply versioned data with no manual refresh.
