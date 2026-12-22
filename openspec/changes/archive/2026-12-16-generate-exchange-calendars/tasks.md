## 1. Rule calendar

- [x] 1.1 Select a maintained library and prove it reproduces the 1,249 shipped JSE sessions exactly.
- [x] 1.2 Compute sessions per window in the market profile and delete `src/jseCalendar.ts` and its generator. Prove a second market offline.

## 2. Closures from data

- [x] 2.1 Drop and report a rule session missing for every instrument. Fail closed per instrument when only some are missing, and name the date for a single instrument.

## 3. Verify and document

- [x] 3.1 Inject the clock and test at 2031 and 2040, with 2028 and 2035 windows.
- [x] 3.2 Update `docs/market-data-policy.md`, run unit and browser checks, and validate the change.
