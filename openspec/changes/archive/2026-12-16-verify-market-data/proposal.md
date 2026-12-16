## Why

The current checks establish that a daily series has the right shape and covers the expected JSE sessions. They do not establish that the returns are correct: the documented Yahoo `NPN.JO` snapshot materially under-adjusts a confirmed cash dividend. The next milestone needs independently checked JSE returns before using real data for portfolio analysis.

## What Changes

- Start with `ETF5IT` and `NPN`. Compare complete, bounded windows of adjusted daily returns against independent JSE-price and corporate-action evidence. Record the methods, tolerances, discrepancies, and limits of each verdict.
- **BREAKING** for real-data optimisation: block the run if any requested instrument has unverified history or a known discrepancy in the selected window. Keep that reason distinct from insufficient coverage or stale data; stale opt-in cannot waive verification.
- Run a local, private pilot with real holdings and any permissioned data supplied privately by the operator. Report a blocked pilot if the evidence or inputs are incomplete. Evaluate permissioned exchange or vendor data and operator-supplied exports if Yahoo cannot qualify.
- Require a separate operator publication decision backed by documented usage rights for the intended use. This change does not authorize live Yahoo requests, purchase data, publish, or deploy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: Adds independent return verification and eligibility checks, a bounded private pilot, and a separate market-data rights and publication gate.

## Impact

Touches local history intake, the analysis path before HRP, history status in the browser, and market-data operating documentation. Uses the existing XJSE calendar, explicit lookbacks, and local portfolio workflow. No change to HRP, trade estimates, ticker syntax, or public hosting.
