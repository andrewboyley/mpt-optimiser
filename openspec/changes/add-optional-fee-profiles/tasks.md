## 1. Implement the fee profiles

- [ ] 1.1 Define the shared fee-estimation interface and adapt Standard without changing its current trade recommendations.
- [ ] 1.2 Implement EasyEquities using a validated, independently replaceable tariff snapshot. Verify component amounts, per-order brokerage minimums, VAT, supported and unsupported inputs, and nondecreasing total buy cost at rounding and tariff boundaries with synthetic cases.

## 2. Connect the profiles to the portfolio workflow

- [ ] 2.1 Persist the profile choice, previously saved Standard settings and the EasyEquities wallet. Ignore legacy eligibility data. Handle legacy records and reloads.
- [ ] 2.2 Apply the selected profile to actual order sizes. Verify fees and funding after buy resizing and rounding, and confirm target weights remain unchanged across profiles.
- [ ] 2.3 Show supported scope, tariff provenance, estimation limits, unavailable trade estimates, estimated fees, residual cash, current and projected weights and remaining gaps to the target.

## 3. Verify and document

- [ ] 3.1 Run the relevant unit, browser and repository checks. Verify profile switching, persistence, affordability, projected allocations and unchanged defaults without contacting the broker. Document how to review, validate and replace tariff data.
