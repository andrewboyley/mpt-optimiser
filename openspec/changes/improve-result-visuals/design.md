## Decisions

- Paired horizontal bars, not a dumbbell: the user reads two magnitudes and a move, and bars with direct % labels read at 320 px without a legend. The ticker and signed point move sit in the left gutter; the target bar is blue, now is a grey outlined bar, and labels name each bar ("now", "target") so colour is never the only cue.
- Rows are sorted by target descending, one focusable row each, with arrow-key readout like DotPlot.
- The review table (now, target, after trades, gap, cash) is kept as visually hidden text.
- With no trade plan there is no current weight, so rows show the target bar only.
- DotPlot stays for Risk share and is not touched.
