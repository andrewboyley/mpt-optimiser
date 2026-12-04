## 1. Establish verification evidence

- [x] 1.1 Confirm that `market-data-history` is synced from `migrate-to-svelte-easyequities`, reconcile this delta if the canonical wording differs, and record the fixed initial review window and criteria from the design.
- [x] 1.2 Identify a permissioned independent exchange-close reference and action history for ETF5IT and NPN. Record availability, provenance, exact dates and terms, or the access blocker and next option. Do not acquire data or enable live Yahoo retrieval without separate permission.
- [ ] 1.3 Add a repeatable offline comparison of the consumed daily returns and full-window compounded return, with source, session and action checks. Exercise passing and failing synthetic inputs, including a ZAc cash dividend, a split, and a missing reference session.
- [x] 1.4 Record bounded evidence verdicts for ETF5IT and NPN, including the documented December 2025 NPN discrepancy and the October 2025 split check. If full data is unavailable, record the missing evidence and leave the affected windows ineligible.

## 2. Enforce market-data eligibility in the app

- [ ] 2.1 Bind verification records to source, instrument, method and normalized observations for the exact analysis window. Apply the check before HRP and trade estimates through the common browser analysis path, including fresh, cached, stale and explicit one-year runs.
- [ ] 2.2 Show source, window and actionable status for unverified or discrepant series, and invalidate superseded results on a blocked run. Use offline integration checks for a matching verified run, mixed eligible/ineligible holdings, a changed cached or refreshed price, and stale consent with a known discrepancy.
- [ ] 2.3 Default the Yahoo function to blocking outbound retrieval without an explicitly enabled, documented operator decision for that environment. Verify the disabled path makes no upstream request; use stubs for permitted-path regression checks.

## 3. Decide and exercise the private pilot

- [ ] 3.1 Document the offline local pilot path and separate rights decisions, covering an eligible source, use scope, access and retention, and public release approval. Record unresolved or denied rights and the permissioned alternative or deferral; keep public deployment out of this change.
- [x] 3.2 Run the existing type, build and relevant browser checks offline, including the local pilot path with synthetic inputs. Record synthetic results separately.
- [ ] 3.3 With privately supplied operator inputs and verified, permissioned history, exercise the real workflow locally and record a non-sensitive outcome. If prerequisites are absent, record the real pilot as blocked with the reason and available next option.

The real pilot is blocked on a permissioned independent full-window reference and private operator inputs. See [evidence.md](evidence.md).
