## 1. Establish the calendar source

- [ ] 1.1 Select the source (design decision 5: public holidays, cross-checked), and verify it for XJSE and a second exchange: coverage, licence, hosting, and delivery of routine updates and ad hoc corrections without application source edits. Document the selection before replacing the current calendar.
- [ ] 1.2 Add a scheduled job that regenerates the calendar, cross-checks sources, fails on unexplained disagreement and opens a pull request when it changes.

## 2. Resolve sessions in the normal analysis flow

- [ ] 2.1 Resolve and validate sessions by exchange and date range, including the preceding session. Preserve known JSE closure corrections, and retain shortened sessions.
- [ ] 2.2 Cache generated sessions by exchange and revision. Reuse only still-valid full coverage on source failure; invalidate conflicts when a correction becomes available.
- [ ] 2.3 Use the resolved sessions in normal alignment and explain unsupported exchanges or inadequate coverage. Keep editing available and preserve price-verification and stale-consent behavior.

## 3. Verify and document

- [ ] 3.1 Exercise the same workflow with two exchanges and differing holidays. Cover known JSE closures, shortened sessions, exchange isolation, unavailable sources, complete and incomplete cache coverage, and dates beyond the old cutoff wherever the selected source establishes coverage.
- [ ] 3.2 Document coverage and source renewal, run the relevant offline browser and unit checks, and validate the OpenSpec change.
