## 1. Rules (S4, S8)

- [ ] 1.1 `setHomeCurrency` and `effectiveHomeCurrency`; saved through the session.
- [ ] 1.2 Import scope covered by a session test (holdings only, wallets created, cash and fees kept).
- [ ] 1.3 Lifecycle `invalidate()` keeps a result as out of date.

## 2. Output (S8)

- [ ] 2.1 Stale message, cash-left-over wording, percentage-points label.
- [ ] 2.2 Copied trades and the CSV carry the wallet; zero-cash notes per wallet.

## 3. Browser (S6, S10)

- [ ] 3.1 Out-of-date results, zero-cash hint, measuring currency, import modal.
- [ ] 3.2 Intro, wallet line, portfolio toolbar, add wallet disclosure.
- [ ] 3.3 Phone bar, bottom padding, scroll and focus after analysing.
- [ ] 3.4 Symbol errors on the field, search unavailable, undo in the card.
- [ ] 3.5 `tests/ux-flow-e2e.mjs` in `scripts/test-browser.mjs`; existing suites updated for the new wording.

## 4. Verify

- [ ] 4.1 DESIGN.md and README; `just verify`, `just browser`; screenshots at 320 and 1440.
