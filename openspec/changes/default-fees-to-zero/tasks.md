## 1. Defaults

- [x] 1.1 New portfolios and records without fee fields get 0 for all four settings.
- [x] 1.2 Clearing a fee field sets it to 0.

## 2. Analysis

- [x] 2.1 Remove the missing-fee error and the auto-open of Fees; keep range validation.
- [x] 2.2 The Fees fields show 0.

## 3. Verify

- [x] 3.1 Unit tests for defaults, decode, empty edit and zero-fee pricing.
- [x] 3.2 Browser test: a fresh app analyses with no fee input and shows zero fees.
- [x] 3.3 Update README and `docs/fee-schedules.md`; run `just verify` and `just browser`.
