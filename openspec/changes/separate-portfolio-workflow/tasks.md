## 1. Confirm and preserve existing behavior

- [ ] 1.1 Reproduce or rule out the audited failures on the actual Carbon and fee-profile integration baseline. Identify existing modules to reuse and capture behavioral regression cases.

## 2. Separate portfolio and analysis responsibilities

- [ ] 2.1 Give decoding and storage a focused interface. Cover malformed saved identifiers, failed writes, valid legacy records and existing confirmation behavior.
- [ ] 2.2 Isolate the analysis workflow from the view. Snapshot its inputs, reject superseded results and use typed outcomes for stale retry. Cover a deferred history response while the portfolio changes.
- [ ] 2.3 Wire the normal Carbon entry point to these responsibilities. Keep current fee profile selection, holdings CSV, market-data verification and local-only data behavior.

## 3. Verify the integrated workflow

- [ ] 3.1 Run unit and browser checks on the integration branch and strict OpenSpec validation. Review dependencies, and split code and tests by responsibility rather than size.
