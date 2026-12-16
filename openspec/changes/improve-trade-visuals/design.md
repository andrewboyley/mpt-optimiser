## Context

Weights come from the existing allocation review; funding comes from the trade plan. Nothing new is calculated in the domain.

## Decisions

1. Bar scale, signed delta, amount share and funding split live in `src/trade-visuals.ts`, unit tested, so templates stay plain.
2. The weight bar sits under the ticker so the table keeps four columns and fits 320px.
3. Colour is functional: `support-success` and `support-error` fills; text uses darker AA tokens. Meaning is also in text, arrows and accessible names.
4. One real table, no subheader rows. Totals move to a labelled group above it.
