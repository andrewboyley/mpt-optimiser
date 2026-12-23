## ADDED Requirements

### Requirement: Results stay when inputs change

The application SHALL keep a finished result when the user edits cash, fees, holdings, wallets, the analysis window or the measuring currency. It SHALL dim the result and show "Your inputs changed. Analyse again to update." with an "Analyse again" button. Running a new analysis SHALL replace the result. A change made while a run is in progress SHALL stop that run without publishing it.

#### Scenario: Edit after analysing

- **WHEN** a user analyses, then changes a fee
- **THEN** the trades stay visible and dimmed with the notice and button, and the button runs a new analysis that clears the notice

### Requirement: Say when a wallet has no cash

When a wallet has holdings and no cash the application SHALL show, without blocking analysis, "No cash to invest in this wallet, so it can only rebalance by selling to buy." under that wallet's cash field and in that wallet's trade group.

#### Scenario: Zero cash

- **WHEN** a wallet with holdings has cash 0 and the user analyses
- **THEN** the analysis runs and the hint shows in the card and in the trade group

### Requirement: Trades name their wallet

Whenever the portfolio has more than one wallet, each trade group SHALL have a heading with its wallet's name, including when only one wallet has trades, and the copied text SHALL put each group under a line with that wallet's name. The trade CSV SHALL have a `wallet` column.

#### Scenario: One wallet trades among several

- **WHEN** a portfolio has two wallets and only one has trades
- **THEN** the group shows that wallet's heading and the copied text starts with it

### Requirement: Plain wording in results

Results SHALL say "Cash left over" for the cash a plan leaves, "Measured in" for the analysis currency, and SHALL explain weight changes as percentage points. Stale prices SHALL read "Prices are N days old (last close DATE)", with an "Use old prices anyway" action that keeps the existing opt-in rules.

#### Scenario: Old prices

- **WHEN** the latest common price date is more than four days old
- **THEN** the message gives the number of days and the last close date and offers "Use old prices anyway"

### Requirement: Analyse is reachable on a phone

Below 42rem the application SHALL show a fixed bottom bar with the holdings count and the Analyse portfolio action, with a 44px target, the device's safe-area inset and no motion, and SHALL pad the page so the bar covers no content. After a successful analysis the results SHALL scroll into view with focus on the trades heading.

#### Scenario: Analyse from the bar

- **WHEN** a user on a 390px screen taps Analyse portfolio in the bar
- **THEN** the results scroll into view and the trades heading has focus

### Requirement: Every wallet has a section in the trades

The trade review SHALL give every wallet a section with its heading. A wallet with no trades SHALL say why in one line and what happens to its cash, using the above-target and skipped-trade data. Notes about a wallet (no cash, limits, above target, skipped trades, sale proceeds) SHALL sit in that wallet's section.

#### Scenario: A wallet has nothing to trade

- **WHEN** a wallet holds only above-target holdings and has US$200.00 cash
- **THEN** its section reads "No trades. … money can't move to other wallets, so US$200.00 stays as cash."
