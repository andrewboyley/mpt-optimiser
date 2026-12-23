## Why

With several wallets the Proposed trades section is a long scroll. A reader cannot see which wallets have trades, cannot fold what is done, and can copy only the whole plan.

## What Changes

- A wallet strip under the intro: one link per wallet with its trade count and status. A link opens a folded wallet and moves focus to its heading.
- Each wallet with trades folds from its heading. A one-line summary stays visible when folded. The full totals sit behind "Totals and funding".
- Copy and CSV for one wallet, beside the whole-plan actions. Not shown for one wallet.
- A limit note no longer shows on a wallet that has no trades.

## Capabilities

### Modified Capabilities

- `portfolio-rebalancing`: Proposed trades gain navigation, folding and per-wallet export.

## Impact

`TradeReview` component, `walletOverview` in `trade-visuals`, `skippedCount` on wallet sections, browser suite `trades-nav-e2e`. No planner change.
