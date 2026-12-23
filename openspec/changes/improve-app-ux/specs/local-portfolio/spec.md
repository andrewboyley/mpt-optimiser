## MODIFIED Requirements

### Requirement: Holdings CSV compatibility

The application SHALL support importing the current `ticker,value` and legacy ticker-indexed `amount` holdings CSV formats into the portfolio. It SHALL validate the complete import before replacing records and SHALL export holdings as `ticker,value` in ZAR. An import SHALL replace holdings only: it SHALL create a wallet the file names and the portfolio lacks, and SHALL leave every wallet's cash, fees and name unchanged. It SHALL confirm the replacement in the same modal pattern as clearing holdings, never a browser dialog, and SHALL report how many holdings it imported and into which wallets.

#### Scenario: Import and export existing holdings

- **WHEN** a user imports a valid supported-format file, confirms the replacement, and exports the portfolio
- **THEN** the downloaded CSV contains the portfolio's tickers and cash values in the current format

#### Scenario: Reject invalid rows without partial replacement

- **WHEN** a CSV contains an invalid or negative amount, an unsupported instrument, or conflicting duplicate rows
- **THEN** the application identifies the validation problem and leaves saved holdings unchanged

#### Scenario: Import keeps cash and fees

- **WHEN** a user confirms an import for a portfolio whose wallets have cash and fees
- **THEN** the holdings are replaced, a wallet the file names is created, and every existing wallet keeps its cash and fees

#### Scenario: Decline an import

- **WHEN** a user cancels the import confirmation
- **THEN** the holdings are unchanged and no browser dialog was shown

## ADDED Requirements

### Requirement: Choose the measuring currency

The application SHALL let a user choose the currency risk is measured in from the currencies of the portfolio's wallets, labelled "Measure in" in the Analyse panel with one line saying it changes how risk is measured, not where money sits. The choice SHALL be saved with the portfolio and used as the analysis home currency. It SHALL default to the saved home currency while a wallet uses it, otherwise to the first wallet's currency.

#### Scenario: Change the measuring currency

- **WHEN** a user holding ZAR and USD wallets picks USD in "Measure in" and reloads
- **THEN** the selector still shows USD and the next analysis reports prices measured in USD

#### Scenario: The chosen currency's wallet is removed

- **WHEN** the saved currency is no longer used by any wallet
- **THEN** the selector shows the first wallet's currency

### Requirement: Guide a first visit

While the portfolio has no holdings the application SHALL show one line of purpose, the three steps "Add holdings to a wallet", "Set cash and fees" and "Analyse", and a link to Help. It SHALL hide them once a holding exists. One short line near the Wallets heading SHALL say that each wallet is a separate account and money stays in the wallet it is in.

#### Scenario: First visit

- **WHEN** a user opens the application with no holdings
- **THEN** the purpose, the three steps and the Help link are shown

#### Scenario: Holdings exist

- **WHEN** a holding is added
- **THEN** the intro is no longer shown

### Requirement: Portfolio actions are grouped

Import, Export, Clear all holdings, Add wallet and, with several wallets, Expand all and Collapse all SHALL sit in one portfolio toolbar above the wallet cards, each with a 44px target. Add wallet SHALL open its form on demand.

#### Scenario: Reach portfolio actions

- **WHEN** a user has three wallets
- **THEN** the portfolio actions are above the first wallet card, not below the last

### Requirement: Undo beside the removed row

After a holding is removed the application SHALL show the undo notice inside the wallet card that lost it, announced as a status. The notice SHALL stay at least 15 seconds and SHALL not close while the pointer or keyboard focus is inside it. If focus was inside when it closes, focus SHALL move to that card's heading.

#### Scenario: Remove from the first of three cards

- **WHEN** a user removes a holding from the first wallet card
- **THEN** the notice appears in that card

### Requirement: Errors appear beside their field

A symbol that cannot be added SHALL show its reason as the invalid text of that card's Symbol field and move focus there, not as a page-level notice. When symbol search is down the field SHALL say "Search unavailable" and that a typed symbol still works, never "No results".

#### Scenario: Unknown symbol

- **WHEN** a user adds a symbol the price service does not know
- **THEN** the Symbol field of that card shows the reason and has focus
