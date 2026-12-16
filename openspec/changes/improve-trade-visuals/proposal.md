## Why

The proposed trades table shows weights as text and buries totals in footer rows. Direction, size and funding are hard to see at a glance, and the weights column is hidden at 320px.

## What Changes

- Show each ticker's weight now to target as a small bar with a signed point change, visible at every width.
- Show the amount with a sign, arrow and a faint size bar; keep a plain Buy or Sell word.
- Replace the footer total rows with one summary strip and a funding bar above the table.
- Make Copy and Download CSV icon buttons beside the heading.

## Capabilities

### Modified Capabilities

- `portfolio-rebalancing`: Readable trade table gains functional visuals and a summary strip.

## Impact

`TradeReview` component, new `Trade*` components, a pure `trade-visuals` module, DESIGN.md and the trade tests. No new dependencies.
