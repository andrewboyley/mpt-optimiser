## ADDED Requirements

### Requirement: Navigable trades for several wallets

When the plan has more than one wallet, Proposed trades SHALL show a wallet strip with one link per wallet giving its name and status (trade count, skipped count). Activating a link SHALL open that wallet if folded and move focus to its heading. Each wallet with trades SHALL fold from its heading and SHALL keep a one-line summary of sales, purchases, fees and cash left over visible when folded; the full totals SHALL be available on demand. Each wallet with trades SHALL offer copy and CSV for its own trades, in addition to the whole-plan actions. A wallet with no trades SHALL show its reason and no limit note.

#### Scenario: Jump to a folded wallet

- **WHEN** a user activates a wallet's link in the strip
- **THEN** that wallet SHALL be open and its heading focused

#### Scenario: Copy one wallet

- **WHEN** a user copies one wallet's trades
- **THEN** only that wallet's trades SHALL be copied, headed by the wallet name
