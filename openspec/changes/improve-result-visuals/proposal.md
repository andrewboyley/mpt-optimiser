## Why

The Target weights item is a five-column table. The move from now to target is not visible, and at 320 px it scrolls sideways. The Weights chart view repeats it. One Help figure clips its amounts.

## What Changes

- Replace the Target weights table with a paired-bar chart: weight now and target per holding, sorted by target, labelled on the bars. The table stays as a hidden text alternative.
- Remove the Weights view from the Charts list; the same numbers are in Target weights and the trade table.
- Keep Help figure labels inside their SVG.

## Capabilities

### Modified Capabilities

- `portfolio-rebalancing`: new Target weights chart requirement; the chart list loses the weights view.

## Impact

`WeightMoves` component, `allocation-review.ts`, `ChartsPanel`, `AnalysisResults`, `HelpTrades`, charts and help browser tests. No new dependencies.
