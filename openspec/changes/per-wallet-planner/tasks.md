## 1. Planner (S9)

- [x] 1.1 Per-wallet funding and proceeds in the same currency.
- [x] 1.2 Minor units per currency (0, 2 and 3 decimals) and per-currency fee minimums.
- [x] 1.3 Water-filling within each currency; order-independent; buys whose fee reaches their value skipped.
- [x] 1.4 Per-wallet totals; skipped sells kept; limited currencies listed.

## 2. Presentation (S10)

- [x] 2.1 Review, visuals, allocation review and export carry currencies; sells, then buys largest first.
- [x] 2.2 Limit note on the plan; per-wallet totals in the UI via `formatMoney`.
- [x] 2.3 Every amount in its own currency, including notices, headings and Help; browser test with a ZAR and a USD holding; 320px, contrast, keyboard.

## 3. Trade order (S9, S10)

- [x] 3.1 Greedy order by closeness to target with wallet affordability, step numbers, order-independent tie-break.
- [x] 3.2 One ordered table with a step number and help line; CSV `step` column first; copy text in step order.

## 4. Group by wallet (S9, S10)

- [x] 4.1 Order grouped by wallet (largest distance reduction first), greedy within each, steps restart per wallet.
- [x] 4.2 One section per wallet in the UI; CSV and copied text grouped by wallet; reworded help line.

## 5. Verify

- [x] 5.1 Update docs; run `just verify` and `just browser`.
