# Useful visuals for the real-portfolio results

Research report, 2026-12-16. Read-only investigation; no source files changed.
Scope: visuals beyond the trade-table work (weight bar, signed amounts, summary strip, funding bar) and the Help page (example slider, heatmap, dendrogram, split tree, drift arrows, waterfall).

## Summary

- Six visuals earn a place now. Five are plain numbers, bars or a short table, not charts: a risk-share table, a concentration line, near-duplicate pairs, fee as a share of each trade, a before/after historical volatility pair, and a data-coverage table.
- The most valuable new check is risk share versus weight. HRP does not equalise risk contribution (it splits by cluster variance, `src/hrp.ts` `allocate`/`variance`), so the user can see what the weights actually produce. This is a check, not a target.
- Four of the six reuse one new pure module (`src/risk.ts`) fed by `aligned.returns`, which `runAnalysis` already computes and then drops (`src/analysis.ts`). They ship together.
- No new dependency. All visuals are inline SVG or Carbon table cells. Every one has a table or text equivalent.
- Rejected: donut, gauge, Sankey, treemap, per-holding price sparklines (for now). They add angle or area reading, forecasting cues, or duplicate the funding bar.
- Evidence is strongest for bars and tables (NN/g, Carbon, Hill 2025) and for risk decomposition as a concept. It is thin for retail comprehension of risk-contribution charts specifically. I found no study of that, so "ADD NOW" rests on first principles and the user's own check-the-rebalance purpose.
- Biggest risk: any volatility or risk figure invites a forecast reading. Label as historical, state the window, never colour red/green.

## Candidate comparison

| #   | Name                                                       | Question answered                                                 | Data exists today?                 | Effort    | Verdict                        |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------- | --------- | ------------------------------ |
| 1   | Risk share vs weight table with bars                       | Which holdings drive my portfolio's swings, now and after trades? | Partly: returns computed, not kept | M         | ADD NOW                        |
| 2   | Near-duplicate holdings list (pairs with high correlation) | Do I hold two things that behave the same?                        | Partly: same as 1                  | S after 1 | ADD NOW                        |
| 3   | Correlation heatmap of real holdings                       | Which pairs move together?                                        | Partly: same as 1                  | M         | LATER (reuse Help heatmap)     |
| 4   | Concentration line (largest weight, effective holdings)    | Is the result still lumpy?                                        | Yes                                | S         | ADD NOW                        |
| 5   | Fee as share of each trade                                 | Is any trade eaten by fees?                                       | Yes                                | S         | ADD NOW                        |
| 6   | After-trade drift bands vs target                          | Did the plan land on target?                                      | Yes                                | S         | LATER                          |
| 7   | Before/after historical volatility (two numbers)           | Does the rebalance lower past swings?                             | Partly: same as 1                  | S after 1 | ADD NOW                        |
| 8   | Data coverage table (first/last price date per ticker)     | Which ticker limits or breaks the window?                         | Partly: dates fetched, not exposed | S         | ADD NOW                        |
| 9   | Window sensitivity (1y vs 3y target weights)               | How much do targets depend on the window I chose?                 | Computable                         | M         | LATER                          |
| 10  | Price-history sparkline per holding                        | Does the data look sane, and how fresh is it?                     | Partly: aligned prices dropped     | M         | LATER                          |
| 11  | Holdings composition donut                                 | What do I hold?                                                   | Yes                                | S         | REJECT                         |
| 12  | Sale-funds-buys Sankey                                     | Where does buy money come from?                                   | Yes                                | M         | REJECT (funding bar covers it) |
| 13  | Risk gauge (dial) before/after                             | Am I safer?                                                       | Partly                             | S         | REJECT (use #7 numbers)        |
| 14  | Holdings % of portfolio column                             | Are my inputs what I meant?                                       | Yes                                | S         | LATER                          |

## What the app already has (from code)

| Data                                                                                                  | Where                                                                  | Exposed to UI?                                          | Cost to expose                                                                                                         |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Adjusted-close series per ticker, `retrievedAt`, first/last observation dates                         | `HistoryResult.series` (`src/history.ts`, `src/market/series-rule.ts`) | No, only `endDate`/`startDate`/`stale` reach `Analysis` | Cheap: copy per-ticker first/last date and `retrievedAt` into `Analysis`                                               |
| Aligned prices, daily returns, return dates, boundary date                                            | `AlignedHistory` (`src/alignment.ts`)                                  | No, dropped after `optimiseHrp`                         | Cheap: keep `returns` (and observation count) on the result                                                            |
| Ignored dates per ticker, detected closures                                                           | `AlignedHistory.ignoredDates`, `closedDates`                           | No                                                      | Cheap, rarely useful                                                                                                   |
| Covariance and correlation matrices                                                                   | Built inside `optimiseHrp` (`src/hrp.ts`), not returned                | No                                                      | Cheap: recompute in a pure `risk.ts` from `returns`. Do not edit `optimiseHrp`; it is tuned to match pandas/SciPy ties |
| Cluster order and linkage                                                                             | Inside `optimiseHrp`                                                   | No                                                      | Costly: needs refactor of a verified function. Help page worker's concern                                              |
| Target weights                                                                                        | `Analysis.weights`                                                     | Yes                                                     | n/a                                                                                                                    |
| Current, target, projected weight, gap, projected cash weight                                         | `AllocationReview` (`src/allocation-review.ts`)                        | Yes (Allocation table)                                  | n/a                                                                                                                    |
| Trades, per-trade fee, cash impact, funded-by-cash vs sales, skipped sells, residual cash, total fees | `TradePlan`/`TradeReview`                                              | Yes                                                     | n/a                                                                                                                    |
| Stale flag, price end date, window years, storage flag                                                | `Analysis`                                                             | Yes                                                     | n/a                                                                                                                    |
| Fee schedule detail (rate, minimum)                                                                   | `FeeSchedule`                                                          | No                                                      | Not needed; per-trade fee already known                                                                                |

Notes from the code that shape the visuals:

- `currentWeight` is a share of invested holdings only; `projectedWeight` includes residual cash (`src/allocation-review.ts`). Any risk or concentration figure must say which base it uses. Cash has zero volatility, so compute risk on invested weights renormalised.
- A ticker with too little history makes `alignHistory` throw a message that does not name the ticker (boundary-session error). Coverage data is most useful on that failure path.
- `optimiseHrp` sample covariance uses n-1; a `risk.ts` copy must match it.
- No return forecasts exist anywhere; keep it that way.

## Candidate detail

### 1. Risk share vs weight table with bars — ADD NOW

- **Question:** which holdings account for most of my historical swings, compared with how much money is in them, now and after trades?
- **Placement:** results, a collapsed accordion item next to "Target weights" (spec: show only what is needed to act). A one-line headline could sit in the summary strip: "Top risk: X, 41% of risk on 22% of money."
- **Data:** weights now/after/target (exist), covariance from `aligned.returns` (not exposed). Formula: `RC_i = w_i (Σw)_i / σ_p`, share = `RC_i / σ_p`; shares sum to 100% (Euler identity; riskhub, quants.wiki). Use shares of volatility, not variance contributions summed (quants.wiki warns mixing them is a silent error).
- **Columns:** Ticker, Weight (now/target), Volatility (annualised), Risk share. Two thin bars per row on a shared 0 to max scale (weight bar, risk bar) so length is directly comparable (NN/g: length beats angle and area).
- **320px:** table stays a table; hide the volatility column below ~480px, keep weight and risk share. Bars are decorative `aria-hidden`; the numbers in the cells carry the data. Each row's `<td>` text reads "Weight 22.0%, risk share 41.3%".
- **Screen reader:** native table with caption "Share of historical risk by holding, window 2023-12-15 to 2026-12-15".
- **Effort:** M. New pure `src/risk.ts` plus tests, `Analysis` gains `returns` or a `risk` field, one component. No dependency.
- **Risks:**
  - HRP does not equalise risk shares. Seeing unequal shares may read as "HRP failed". Add one line: "HRP balances variance between clusters, so shares are not equal."
  - Shares depend on the covariance estimate and window (sample covariance is noisy; Springer 2015 and QF 2021 show risk-parity risk contributions are sensitive to estimation error). Say "historical, in this window".
  - Marginal contribution is local; a large trade changes it (quants.wiki). Use component share of the actual weights, not marginal.
  - Do not colour by good/bad.

### 2. Near-duplicate holdings list — ADD NOW

- **Question:** do I hold two tickers that behave almost the same, so the portfolio is less diversified than the ticker count suggests?
- **Placement:** results, same accordion as #1 (one block "Risk").
- **Data:** pairwise correlation from `returns` (not exposed). Same `risk.ts`. List only pairs with correlation ≥ a fixed cut-off (suggest 0.80, labelled; see open questions), sorted descending, max 5 rows. Empty state: "No pairs above 0.80."
- **Presentation:** text rows: "A and B: correlation 0.93. These moved together in this window." Value and a thin bar from 0 to 1. Not a heatmap.
- **320px:** a list; no horizontal scroll. Names wrap.
- **Screen reader:** plain list, each row one sentence.
- **Effort:** S once #1 exists.
- **Risks:**
  - 1 to 3 years of daily data gives a noisy correlation; do not show more than one decimal of meaning ("0.93" is fine, never "0.9317").
  - Correlation in this window is not a promise it persists; wording must be past tense.
  - Pair threshold is a judgement. Make it a named constant, say it in the helper text.
  - ETFs and funds may be near-duplicates by design. The user decides; the app does not say "sell".
- Why not a heatmap first: Carbon says tables are the most accessible and least misleading form, and heatmaps need ≥3:1 cell contrast plus labels (Carbon data-viz accessibility). With a typical 4 to 12 holdings a ranked list answers the question directly. FT visual vocabulary notes XY heatmaps are poor at fine differences.

### 3. Correlation heatmap of real holdings — LATER

- **Question:** which pairs move together across the whole portfolio?
- **Placement:** results, below the pair list, or as the real-data mode of the Help heatmap.
- **Data:** same matrix as #1. Reorder needs the HRP leaf order from `optimiseHrp` (not exposed; costly refactor), otherwise order by ticker.
- **320px:** an n×n grid breaks past about 8 holdings; needs a horizontal-safe fallback to the pair list. Cell values must be printed in cells.
- **Effort:** M, reusing the Help worker's component if it takes a matrix prop.
- **Risk:** colour-only reading; false precision; correlation read as causation (FT visual vocabulary warns readers assume causation).
- **Reason for LATER:** #2 answers the decision question; the heatmap is an exploration aid. Revisit when the Help heatmap exists and accepts real data.

### 4. Concentration line — ADD NOW

- **Question:** after the rebalance, is the money still lumpy: how big is the largest holding and how many equal-sized holdings does it behave like?
- **Placement:** summary strip or the line under "Target weights": "Largest: X 31% now, 24% after. Effective holdings: 3.2 now, 4.6 after (of 7)."
- **Data:** exists. `currentWeight` and `projectedWeight` in `AllocationReview`. Effective holdings = 1 / Σ w² (inverse Herfindahl; Wikipedia, Bouma Finance Toolkit, PlanMyWealth). Use invested-only weights.
- **Visual:** text and two numbers; no chart. Optional tiny equal-weight reference ("7 would be equal").
- **320px / SR:** plain text.
- **Effort:** S; one pure function plus a test.
- **Risks:**
  - Weight-only: ignores correlation (Mulden: fifty names that move together are more concentrated than the number says). Pair with #2 or label "by weight".
  - One ETF counts as one holding though it holds hundreds (PlanMyWealth, Morningstar overlap guidance). A JSE user with ETFs may see understated diversification.
  - "Effective holdings" is jargon; use "equal-sized holdings it behaves like" in the tooltip/toggletip.
  - HRP long-only targets are rarely extreme, so the number may barely change; if so, it is a quiet "nothing alarming" check, which is still a result.

### 5. Fee as share of each trade — ADD NOW

- **Question:** is any single trade a poor use of money because the fee takes a large share of it?
- **Placement:** one column or inline text in the existing trade table ("Fee 0.9%"); flag trades where the share is above a constant.
- **Data:** exists: `estimatedFeeAmount / grossAmount` in `TradeReviewRow`. Also surfaces skipped sells (`skippedNote`).
- **Visual:** a number, plus the word "high" when above a threshold, not colour alone. No chart. If worker (a) adds data bars on amounts, put the fee percentage as text beside the fee value rather than another bar.
- **320px:** fits as secondary line under the amount in the existing responsive row.
- **SR:** "fee 0.9% of trade" in the cell text.
- **Effort:** S.
- **Evidence:** Vanguard rebalancing research finds costs, not frequency or threshold, decide between strategies, and that proportional costs argue for trading to the band rather than the target (Vanguard 2010/2015). It is a clear reason to show fee drag.
- **Risks:**
  - A low percentage on a tiny trade can hide that the trade is pointless; the threshold should depend on gap size, not only fee share. Keep wording to what it is: fee share.
  - Fee minimums make small buys costly; this visual is exactly where that appears.
  - Do not imply fee savings from skipping, because skipping leaves drift. Verdict is the user's.
  - Percent is of gross trade value, say so.

### 6. After-trade drift bands vs target — LATER

- **Question:** does the plan land on target; what gap is left and why?
- **Placement:** third marker on worker (a)'s now-to-target weight bar, plus the existing Allocation table's "After trades" and "Gap" columns.
- **Data:** exists (`projectedWeight`, `gap`).
- **Why LATER:** the Allocation table already shows After and Gap in numbers; worker (a) is building the bar. Adding a third marker is a small extension once that lands. Do not draw a tolerance band: Vanguard's 5% bands are for asset classes in broad stock/bond portfolios (Vanguard 2015), not single-stock weights, and the app has no user band setting.
- **Risk:** gaps appear when fees, skipped sells or insufficient cash prevent a full move; without an explanation the user suspects a bug. Pair with a short reason ("fee not below sale value", "cash used up").
- **320px/SR:** text "after trades 12.3%, 0.4 pt below target".
- **Effort:** S.

### 7. Before/after historical volatility — ADD NOW

- **Question:** over the same past window, would the proposed mix have swung less than my current mix?
- **Placement:** footer line of the risk block: "Historical volatility in this window: 14.2% now, 11.8% after trades. Not a forecast."
- **Data:** `σ_p = √(wᵀΣw)` on invested weights for current and projected portfolio. Same `risk.ts`. Annualise with `√(returns per year)`, where returns per year = `returnDates.length / lookbackYears` (do not hardcode 252).
- **Visual:** two numbers and an arrow glyph plus the words "lower"/"higher". No gauge.
- **320px/SR:** text.
- **Effort:** S after #1.
- **Evidence:** FCA CP24/30 proposes standard deviation as the single risk metric because it represents risk across the widest range of assets, and notes consumers lean on past performance as predictive and find a risk scale helpful; the ABI research found 82% of consumers found a risk indicator useful but that past-performance disclaimers are read as boilerplate. That supports a number, and also supports hard labelling.
- **Risks (forecasting):**
  - A user may read "11.8%" as the portfolio's future risk. The Leeds study found the standard past-performance disclaimer had little effect on investor choices (Leeds 2021), so a footnote is not enough; the wording must be in the line itself ("would have", "in this window").
  - The sample is 1 or 3 years; one calm year gives a low number.
  - HRP is not minimum-variance, so "after" can legitimately be higher than "now" when the current portfolio is concentrated in a low-volatility holding. That is a correct and useful finding; present it neutrally, no red.
  - The "after" mix includes residual cash at zero volatility if cash share is included; state the base.

### 8. Data coverage table — ADD NOW (as a table, not a timeline)

- **Question:** which ticker's data limits the window, and how fresh is each?
- **Placement:** results, in a collapsed "Data used" accordion item; also shown on the failure path ("no common sessions", "history too short").
- **Data:** per-ticker first and last observation date, `retrievedAt`, observation count in window, count of ignored dates (`AlignedHistory.ignoredDates`). Not exposed today; cheap.
- **Visual:** table with Ticker, First price, Last price, Retrieved. Optional one-pixel strip per row on a shared date axis is LATER.
- **320px:** four short columns fit; ISO dates are 10 characters.
- **SR:** native table with caption.
- **Effort:** S (copy fields into `Analysis`), M if a failure-path variant needs the thrown error to carry the ticker.
- **Risks:** a mostly redundant block when everything is fine; keep collapsed (spec "Show only what the user needs to act"). Do not show "data quality score".
- **Why a table not a timeline:** with a fixed 1 or 3 year window, a short-history ticker causes a failure rather than silently shortening the range, so the useful content is two dates per ticker. A timeline adds a drawing for two numbers (Tufte: a few numbers belong in a table).

### 9. Window sensitivity (1y vs 3y targets) — LATER

- **Question:** if I had chosen the other window, would these target weights change much?
- **Placement:** results, an extra column in the target-weights table: "1y", "3y", difference in points.
- **Data:** run `alignHistory` and `optimiseHrp` for both windows from the same fetched series. Computable; needs a second alignment that can fail independently (stale or short history for 3y).
- **Effort:** M (two outcomes, failure handling, tests).
- **Evidence:** covariance estimation error is the main weakness of risk-based portfolios (Springer 2015; Investment Analysts Journal 2020); HRP shows a smaller spread across estimators (1.8% ex-post volatility, QF 2025) but not zero.
- **Risks:** encourages window shopping; two sets of weights confuse the "trade plan is based on this one" message. Show only for the already-chosen plan.
- **Why LATER:** the most honest "can I trust this?" visual, but it changes the analysis lifecycle, which is a bigger change than the visuals above.

### 10. Price-history sparkline per holding — LATER

- **Question:** does the data I fetched look sane (no flat line, jump or gap), and does it end when I expect?
- **Placement:** results, in the Data used table (#8), one sparkline column.
- **Data:** `AlignedHistory.prices` (dropped today). Rebase each to 100 at the boundary date so all share a scale.
- **Evidence:** Tufte: sparklines give a context around a number and reduce recency bias; data-ink ratio 1.0, no axes. The ABI and FCA material shows people use price-history graphs to gauge volatility and also to infer future returns.
- **Risks:** shape invites trend-chasing ("it's been rising"); Leeds found novices chase past returns. Adjusted-close splits and dividend adjustments can look like dips. No labels of return.
- **320px/SR:** fixed 80×20 px SVG; text alternative "Rebased to 100 on 2023-12-15; ended at 131 on 2026-12-15; low 92, high 134". Readers need start and end labels or the line is "dequantified" (Tufte).
- **Effort:** M.
- **Why LATER:** adds past-performance imagery to a tool that should not suggest forecasts; the check it enables (data sanity) is already served by #8.

### 11. Holdings composition donut — REJECT

- Comparison: donut vs bar for the part-to-whole question.
  - Hill 2025: pie/donut equal to bar for part-whole estimation; bar better for ranking when values differ by under about 3 points; bar quicker; less confident users struggled more with pie/donut.
  - NN/g: pie and donut are hard to read accurately; use bars.
  - Carbon chart anatomy: slices under 3 degrees need a callout; under 1 degree are not drawn, not keyboard-accessible and appear only in a data table.
  - Observable (blog): pie is fine for few slices that sum to 100%.
- Verdict: the user's decision is comparing now vs target per ticker, which a bar does and a donut cannot. Holdings are often 5 to 15 tickers with small slices. Reject the donut; if a composition view is ever wanted, use the weight column (see #14).

### 12. Sale-funds-buys Sankey — REJECT

- The funding bar from worker (a) already shows cash vs sale proceeds vs left over. The same data in a Sankey needs area/width reading (NN/g lists Sankey among charts to avoid) and nodes for each trade, which fails at 320px.
- The question that matters ("do my buys depend on sales settling?") is a settlement warning, already shown in `settlementNote`.

### 13. Before/after risk gauge — REJECT

- NN/g: gauges are area/angle encodings that do not convey quantity well.
- A dial implies a safe/dangerous scale the app cannot defend: no risk-tolerance input, no benchmark. Use the two numbers in #7.

### 14. Holdings % of portfolio column — LATER

- **Question:** are my entered values what I meant; what is the portfolio split?
- **Placement:** Holdings table (input step), plain column "% of holdings", maybe a thin bar.
- **Data:** exists before any analysis (values only). Excludes cash.
- **Effort:** S. **Risk:** duplicates the "Now" weight on results; adds a column on a 320px table that already has two buttons per row. LATER, and only if users mis-enter values.

## Recommended build order (ADD NOW)

1. **#4 Concentration line** and **#5 Fee as share of trade**: ship first; data exists today, no domain work, low risk. They do not depend on the risk module.
2. **#1 Risk share vs weight table** (with volatility column): the main new check; build `src/risk.ts`, expose `returns` from `runAnalysis`.
3. **#7 Before/after historical volatility**: two numbers from the same covariance matrix; tiny once #1 exists.
4. **#2 Near-duplicate pairs**: one more output of the same matrix; wording and threshold need the user's input.
5. **#8 Data coverage table**: separate data path (per-ticker dates); lowest urgency, but it explains failures that today do not name the ticker.

**Ship together (shared data):** #1, #7 and #2 all read one `risk.ts` result built from `aligned.returns` and the allocation weights; one `Analysis.risk` field, one "Risk" accordion item. #4 and #5 use `AllocationReview` and `TradeReview` only and can ship in the same release as a second batch. #8 stands alone.

Implementation notes:

- Keep `risk.ts` pure and market-agnostic (`npm run lint:market`).
- Do not touch `optimiseHrp`; its pandas/SciPy tie behaviour is verified. Recompute covariance in `risk.ts` with the same n-1 formula and add a test asserting equality of variances with `optimiseHrp` inputs.
- Add a test that risk shares sum to 1 and that equal-volatility uncorrelated assets give shares equal to weights.
- New openspec change needed (spec requirement "Show only what the user needs to act" is relevant); this report does not write one.

## Rejected and why

| Item                                      | Reason                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Holdings donut (#11)                      | Compares angle or area; bar does the now-vs-target job; small slices not accessible (Carbon)         |
| Sankey flow (#12)                         | Duplicates funding bar; fails at 320px; NN/g lists it as hard to read                                |
| Risk gauge (#13)                          | Gauges read poorly (NN/g) and imply a safe/dangerous scale the app cannot support                    |
| Treemap of weights                        | Area encoding, hard with many small tiles (NN/g, FT vocabulary)                                      |
| Efficient-frontier or return/risk scatter | Needs expected returns; implies forecasts; contradicts HRP's purpose                                 |
| Expected-return or fan chart              | Forecasting; FCA notes past-performance bias                                                         |
| Tolerance band shading around target      | Vanguard 5% bands are for asset classes; the app has no band setting; would imply a pass/fail        |
| "Diversification score" out of 10         | False precision, no defensible scale                                                                 |
| Sector/region exposure                    | Needs data not fetched; no market-specific code in shared modules                                    |
| Per-trade colour red/green heat           | Colour-only signal; FCA research found red bars heighten perceived risk disproportionately (Cardiff) |

## Open questions for the user

1. Correlation cut-off for "near duplicate": 0.80, 0.90, or a number you set? (Affects #2.)
2. Should "historical volatility" appear at all (#1, #7), or is any risk number too close to a forecast for this tool?
3. Do you hold ETFs or funds on the JSE? If so, "effective holdings" (#4) will understate diversification; do you want it labelled "by ticker"?
4. Should fee share (#5) carry a flag threshold (for example above 1% of trade value), or numbers only?
5. If a ticker has too little history, do you want the analysis to fail (today) or to name the ticker and offer a shorter window? (Affects #8 and #9.)

## Sources

| URL                                                                                                                                                                                        | Type                                                 | Takeaway used                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/developers                                                                                                    | Vendor doc (Carbon)                                  | Pair visuals with a data table; table headers and captions                                                                                        |
| https://www.carbondesignsystem.com/building-blocks/data-visualization/chart-anatomy                                                                                                        | Vendor doc (Carbon)                                  | Donut slices under 1 degree are not drawn nor keyboard-accessible; label directly on chart                                                        |
| https://www.carbondesignsystem.com/building-blocks/data-visualization/legends                                                                                                              | Vendor doc (Carbon)                                  | Label directly; avoid hidden legends; texture as alternative to colour                                                                            |
| https://www.carbondesignsystem.com/building-blocks/data-visualization/color-palettes                                                                                                       | Vendor doc (Carbon)                                  | Gradients discouraged; status colours are alerts only                                                                                             |
| https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/color                                                                                                         | Vendor doc (Carbon)                                  | Do not rely on colour alone; 3:1 non-text contrast                                                                                                |
| https://medium.com/carbondesign/color-palettes-and-accessibility-features-for-data-visualization-7869f4874fca                                                                              | Blog by Carbon team                                  | "View as data table" is the most accessible, least misleading form; outlines and dividers for low-contrast cells                                  |
| https://helios.hashicorp.design/patterns/data-visualization                                                                                                                                | Vendor doc (HashiCorp)                               | Labels must not truncate; test at small viewports and 400% zoom                                                                                   |
| https://www.nngroup.com/articles/dashboards-preattentive/                                                                                                                                  | Practitioner research (NN/g)                         | Length and position read best; pie, donut, gauge, treemap poor                                                                                    |
| https://www.nngroup.com/articles/choosing-chart-types/                                                                                                                                     | Practitioner research (NN/g)                         | Prefer bar, line, scatter; Sankey and dendrograms are hard to read                                                                                |
| https://journals.sagepub.com/doi/10.1177/14738716241259432                                                                                                                                 | Peer-reviewed (Hill 2025, Information Visualization) | Pie/donut equal to bars for part-whole; bars better for ranking differences under about 3 points; less confident users struggle with pies         |
| https://old.observablehq.com/blog/truth-about-pie-charts                                                                                                                                   | Blog                                                 | Pies are acceptable for few categories that sum to 100%; counterweight to NN/g                                                                    |
| https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/                                                                                                           | Primary (Tufte)                                      | Sparklines: word-sized, quantified by nearby numbers; reduce recency bias; a table beats a graph for few numbers                                  |
| https://ft-interactive.github.io/visual-vocabulary/ and https://github.com/ft-interactive/chart-doctor/blob/master/visual-vocabulary/README.md                                             | Primary (FT)                                         | Deviation = diverging bar; heatmap poor at fine differences; correlation read as causation                                                        |
| https://www.fca.org.uk/publication/consultation/cp24-30.pdf                                                                                                                                | Primary (regulator consultation)                     | Standard deviation proposed as the risk metric; past-performance bias is persistent; visuals help comprehension                                   |
| https://orca.cardiff.ac.uk/id/eprint/163006                                                                                                                                                | Peer-reviewed (Cardiff)                              | Graphs convey gist, text carries precision; red bars raise perceived risk disproportionately                                                      |
| https://www.sambuz.com/doc/research-into-presentation-of-risk-and-return-to-pdf-document-141530                                                                                            | Industry research (ABI), PDF mirror                  | 82% found a risk indicator useful; consumers use past-performance graphs to gauge volatility; mirror not original host                            |
| https://business.leeds.ac.uk/faculty/news/article/713/past-performance-disclaimer-does-not-lead-to-good-investment-decisions                                                               | University press summary                             | Standard disclaimers barely change decisions; novices chase past returns                                                                          |
| https://engineering.purdue.edu/~ebertd/vis09/FinVis_03_30_2009.pdf                                                                                                                         | Peer-reviewed (IEEE VAST)                            | Visual risk-contribution display improved decisions versus tabular (27 students; small sample)                                                    |
| https://doi.org/10.3905/jpm.2016.42.4.059 and https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2708678                                                                                  | Primary (López de Prado, JPM 2016)                   | HRP: lower out-of-sample variance than CLA, less risky than traditional risk parity (abstract only read)                                          |
| https://www.pfolio.io/academy/risk-contribution-analysis                                                                                                                                   | Blog/educational                                     | Risk contribution depends on the covariance estimate and window; 60/40 is about 98/2 in risk                                                      |
| https://riskhub.org/blogs/component-contribution-to-portfolio-risk                                                                                                                         | Blog                                                 | Worked example: equities 60% of money, 92% of risk; Euler identity                                                                                |
| https://quants.wiki/portfolio/                                                                                                                                                             | Blog/reference                                       | Contributions sum for volatility, not variance; marginal contribution is local                                                                    |
| https://www.freshquants.com/learn/qt.position-sizing.risk-budgets                                                                                                                          | Educational blog                                     | 50/50 stock-bond is about 92% stock risk; plain-language framing                                                                                  |
| https://link.springer.com/article/10.1007/s10479-017-2474-7                                                                                                                                | Peer-reviewed                                        | Risk-based weights sensitive to covariance misspecification, differing by method                                                                  |
| https://doi.org/10.1080/14697688.2025.2468268                                                                                                                                              | Peer-reviewed (abstract)                             | HRP spread across estimators 1.8% in ex-post volatility                                                                                           |
| https://themulden.com/metrics/effective-number-of-holdings/                                                                                                                                | Blog/reference                                       | Effective N = 1/Σw²; ignores correlation                                                                                                          |
| https://www.jeroenbouma.com/projects/financetoolkit/docs/portfolio-optimization/diversification-metrics                                                                                    | Open-source docs                                     | Many assets that follow the market are one bet; diversification ratio exists                                                                      |
| https://www.planmywealth.org/glossary/effectiveHoldings                                                                                                                                    | Blog/reference                                       | Fund counts as one holding; worked example                                                                                                        |
| https://www.actuarialsociety.org.za/wp-content/uploads/2025/07/DEFINING-AND-MEASURING-PORTFOLIO-DIVERSIFICATION-1.pdf                                                                      | Peer-reviewed (SAAJ 2020)                            | HHI is the most common weight-based diversification measure                                                                                       |
| https://www.morningstar.com/help-center/portfolio/stock-intersection and https://www.morningstar.com/whats-new/how-to-spot-hidden-overlap-in-your-funds-and-avoid-the-diversification-trap | Vendor doc/article                                   | Overlap shown as a ranked table of positions; "no right answer" for limits                                                                        |
| https://steinmetz.union.edu/abstract/do-investors-understand-portfolios-etfs-investor-awareness-etfs-contributions-portfolio                                                               | Student symposium abstract                           | Only 1.7% of respondents read true stock exposure from standard ETF views; small student sample                                                   |
| https://site.assetmark.com/~/media/assetmark/files/coronavirus/resources/vanguard_isgpore.pdf                                                                                              | Primary (Vanguard Research 2015, PDF mirror)         | No optimal rebalancing frequency or threshold; costs decide; 5% bands for broad asset-class portfolios; trade to band when costs are proportional |
| https://support.wealthfront.com/hc/en-us/articles/209353766-How-often-do-you-rebalance-Wealthfront-Portfolio-accounts                                                                      | Vendor doc                                           | Drift-based rebalancing; per-asset leeway scales with target weight                                                                               |

## Unable to verify

- Teardowns of Riskalyze, Empower, Sharesight, Stock Rover and Portfolio Visualizer UIs: not fetched. Only Morningstar and Wealthfront were read, and only via help pages and articles, not product screens.
- No study found on retail comprehension of risk-contribution bars specifically. #1's value is argued from the risk-decomposition literature (blogs) and the FinVis result (27 students).
- HRP paper read at abstract level only; the claim "HRP does not equalise risk shares" is from the algorithm in `src/hrp.ts`, not the paper.
- Carbon pages read via search excerpts; the Carbon Charts library's heatmap/bar behaviour at 320px not tested.
- No visual was prototyped or rendered; 320px and screen-reader behaviour above are design intent, not test results.
- The 0.80 correlation cut-off, a 1% fee-share flag and `√(returns per year)` annualisation are my proposals, not sourced.
- Worker (a) and (b) code was seen only as untracked files (`src/trade-visuals.ts`, `TradeSummary.svelte`, `TradeWeightBar.svelte`) and part of `TradeReview.svelte`; overlap with their final designs is unchecked.
- Spec files were skimmed by requirement title and two requirements, not read in full.
