## Context

The app has no router and one workspace view.

## Decisions

1. **Hash route.** `#/help` toggles a flag on `hashchange`. The workspace is hidden, not destroyed, so state and running analysis survive. Browser back works.
2. **Example, not user data.** Five fictional tickers with seeded returns feed `hrpDetails`, so heatmap, tree, split and weights agree with what the code does. Help never reads the user's portfolio or analysis.
3. **HRP facts shown.** Single linkage on distance sqrt((1 - correlation) / 2), the leaf order of that tree, then repeated halving of the order, where each half gets weight inversely to its variance. Returns are not forecast.
4. **Inline SVG.** Hand-written, Carbon tokens only. Each SVG has role img with title and desc; numbers are printed so colour is never the only signal.
5. **Diversification curve.** The two-asset variance formula, labelled as the idea behind the method, not what the app computes.

## Risks

The example is illustrative; it is labelled "Example portfolio, not yours".
