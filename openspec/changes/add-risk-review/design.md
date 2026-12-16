## Context

`runAnalysis` already aligns daily returns for HRP and then drops them. The risk checks need the same returns.

## Decisions

1. `src/risk.ts` is pure and market-agnostic. It uses the sample covariance (n - 1) like HRP, annualises with `SESSIONS_PER_YEAR` (252) and names the correlation cut-off once as `NEAR_DUPLICATE_CORRELATION` (0.80).
2. Risk share is each holding's share of portfolio variance, `w_i (Σw)_i / wᵀΣw`, so shares sum to 100%. A zero-variance portfolio gives zero shares, never NaN.
3. Volatility is shown for current holdings and target weights over the same window, on invested weights renormalised to one, in a sentence that says "would have been, in this window". No gauge, return figure or forecast wording.
4. Bars are decorative and `aria-hidden`; the table cells carry the numbers and the table has a caption naming the window. Colour is not the only signal.
5. `Analysis.risk` is always present, so the no-trade and trades-unavailable states still show it.
