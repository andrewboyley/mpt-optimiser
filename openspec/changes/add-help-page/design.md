## Context

The app has no router and one workspace view.

## Decisions

1. **Hash route.** `#/help` toggles a flag on `hashchange`. The workspace is hidden, not destroyed, so state and running analysis survive. Browser back works.
2. **Example, not user data.** Five fictional tickers with seeded returns feed `hrpDetails`, so heatmap, tree, split and weights agree with what the code does. Help never reads the user's portfolio or analysis.
3. **HRP facts shown.** Single linkage on distance sqrt((1 - correlation) / 2) sets only the ORDER of the tickers. The app then cuts that ordered list in half, again and again (at floor(n / 2)), and the calmer half, by variance, gets the larger share. The cuts do not follow the tree joins, so the page draws the cuts as cuts of an ordered list and a unit test keeps a four-asset case where they differ. This describes the app's method, not textbook HRP. Returns are not forecast.
4. **Inline SVG.** Hand-written, Carbon tokens only. Each SVG has role img with title and desc; numbers are printed so colour is never the only signal.
5. **Diversification curve.** The two-asset variance formula, labelled as the idea behind the method and illustrative, not what the app computes. The stat is named "Risk removed at that mix" and says plainly when mixing does not help.
6. **Not advice.** The trades graphic is preceded by "Example only. Not a recommendation." A four-step strip at the top says what the user does next.
7. **Return navigation.** Leaving Help restores the workspace scroll position and moves focus to the Help link.

## Risks

The example is illustrative; it is labelled "Example portfolio, not yours".
