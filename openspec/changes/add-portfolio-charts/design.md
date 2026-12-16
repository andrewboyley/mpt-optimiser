## Context

`runAnalysis` aligns daily prices and returns, then drops them. Charts need dates, rebased prices, rolling volatility, correlations and the HRP order and merges.

## Decisions

1. Hand-written SVG, no chart library. `@carbon/charts-svelte` supports Svelte 5 but adds about 390 kB JS and 213 kB CSS (about 150 kB gzip) to a 1.2 MB bundle, and a d3 stack with its own tooltips and theming to keep in Gray 10. It also cannot draw a heatmap with a dendrogram, nor a dumbbell chart, so most charts would be hand-drawn anyway.
2. Our SVG is under 10 kB, needs no new CSP rule, loads no remote assets, and gives full control of keyboard readouts, 12px axis text at 320px and a text alternative per chart.
3. `src/charts-data.ts` is pure: rebased series, rolling volatility of fixed-weight portfolios (60 sessions, 252 per year, same as the Risk item), Pearson correlations in HRP leaf order, and dendrogram geometry. Chart data is always present, so the no-trade and trades-unavailable states still show it; the weights chart says when no trades were planned.
4. One chart at a time in a Select keeps the page short and works at 320px. Each chart is a described group with arrow-key readouts and a hidden table; the existing Risk table remains the text alternative for risk share.
5. Series use at most five hues, each with a dash pattern or marker. Captions say "would have been, in this window" and "past data only"; no forecasts or return figures. The heatmap is shown for up to 12 tickers, otherwise a ranked pairs list.
