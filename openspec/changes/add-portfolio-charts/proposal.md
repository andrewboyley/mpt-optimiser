## Why

Tables and small bars show the numbers but not how the holdings moved together, how risky the rebalance would have made the past, or where each weight moves. Real charts from the user's own price history let them check the rebalance before acting.

## What Changes

- Add a collapsed "Charts" accordion item after "Target weights" with one chart at a time, chosen from a Select: price history rebased to 100, rolling 60-session volatility for current and target weights, weights now, target and after trades, a correlation heatmap with the HRP dendrogram, and risk share against weight.
- Carry a compact derived `charts` object on the analysis, computed from the same aligned history.
- Add a short Charts rule to DESIGN.md: up to five hues, each with a dash or marker as a second signal.

## Capabilities

### Modified Capabilities

- `portfolio-rebalancing`: Results gain a Charts section.

## Impact

New pure `src/charts-data.ts`, chart components, `Analysis.charts`, DESIGN.md, unit and browser tests. The planner, HRP maths and trade code are unchanged. No new dependencies.
