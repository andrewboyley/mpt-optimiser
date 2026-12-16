## Why

The target weights say what to hold, not what drives the portfolio's past swings. HRP balances risk between groups, so a user cannot tell from weights alone which holdings carry most of the risk or whether two holdings behave the same.

## What Changes

- Add a collapsed "Risk" accordion item after "Target weights" with three plain checks: risk share against target weight per ticker, historical volatility with current and target weights, and near-duplicate pairs.
- Keep a derived risk result on the analysis, computed from the same aligned daily returns as the weights. No raw series are kept.

## Capabilities

### Modified Capabilities

- `portfolio-rebalancing`: Results gain a Risk review.

## Impact

New pure `src/risk.ts`, `RiskReview` component, `Analysis.risk`, DESIGN.md, unit and browser tests. The planner, HRP and trade code are unchanged. No new dependencies.
