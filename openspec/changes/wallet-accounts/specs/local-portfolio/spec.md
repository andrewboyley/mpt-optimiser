## MODIFIED Requirements

### Requirement: Browser-local portfolio records

The application SHALL let users manage one portfolio made of wallets in their browser, without account selection or account-specific eligibility checks. Each wallet SHALL be one record `{ id, name, currency, amount, fees, holdings }`: a stable id, a user-editable name, an ISO currency, cash to invest, the wallet's own buy and sell fee rate and minimum, and its own holdings (each with its provider symbol, currency, exchange and type). It SHALL keep records and results local and request confirmation before replacing or clearing holdings.

#### Scenario: Reload the portfolio

- **WHEN** a user saves wallets with their holdings, cash and fee settings and reloads in the same browser
- **THEN** every wallet and its holdings, cash and fees remain available

#### Scenario: Migrate an earlier JSE record

- **WHEN** a saved portfolio has bare tickers and `cashToInvest`
- **THEN** the application loads each ticker as the `.JO` symbol in ZAR inside one wallet named after its currency, with `cashToInvest` as its cash and the single fee set as its fees

#### Scenario: Migrate the previous multi-currency record

- **WHEN** a saved portfolio has wallets per currency, top-level holdings with currencies and fees per currency
- **THEN** the application creates one wallet per currency named with the currency code, puts each holding into the wallet of its currency and takes each wallet's fees from that currency's entry

#### Scenario: Reset earlier account records

- **WHEN** earlier ZAR or TFSA records exist and the user confirms a warning that both records will be permanently deleted
- **THEN** the application deletes those records and starts one empty portfolio without merging their holdings, cash, or fees

#### Scenario: Decline the account reset

- **WHEN** the user declines to delete earlier account records
- **THEN** the application leaves them unchanged and does not silently merge or replace them

#### Scenario: Cancel a destructive change

- **WHEN** a user declines confirmation to replace or clear holdings
- **THEN** the existing holdings remain available and unchanged

#### Scenario: Request market data

- **WHEN** a user requests prices needed for optimisation
- **THEN** outbound requests contain only market-data parameters and exclude account details, wallet names, position amounts, wallets, fees, and results

### Requirement: Holdings CSV compatibility

The application SHALL export holdings as `wallet,symbol,currency,value` (the wallet's name) and import that format, the earlier `symbol,currency,value` and `ticker,value`, and the legacy ticker-indexed `amount` formats. A row naming a wallet that does not exist SHALL create a wallet with that name and the row's currency; rows of the earlier formats SHALL go to the wallet of the row's currency, created when missing. Earlier `ticker,value` formats are JSE data and SHALL be migrated as bare tickers to `.JO` symbols in ZAR. It SHALL validate the complete import before replacing records. Cash and fees are not part of the CSV.

#### Scenario: Import and export existing holdings

- **WHEN** a user imports a valid supported-format file, confirms the replacement, and exports the portfolio
- **THEN** the downloaded CSV contains each wallet, symbol, currency and value

#### Scenario: Reject invalid rows without partial replacement

- **WHEN** a CSV contains an invalid or negative amount, an invalid symbol or currency, a currency that conflicts with an existing wallet of that name, or conflicting duplicate rows
- **THEN** the application identifies the validation problem and leaves saved holdings unchanged

### Requirement: Browser-local fee settings

The application SHALL store fee settings locally for each wallet: buy rate, buy minimum, sell rate and sell minimum, each defaulting to 0 and shown inside that wallet's card. Standard SHALL be the default for new and existing portfolios lacking these settings.

#### Scenario: Load a record with retired profile fields

- **WHEN** a saved portfolio contains a retired fee profile selection or broker inputs
- **THEN** the application SHALL load it, ignore the retired fields and preserve the saved Standard fee settings

#### Scenario: New wallet has zero fees

- **WHEN** a wallet is created
- **THEN** its buy rate, buy minimum, sell rate and sell minimum SHALL each be 0

#### Scenario: Clearing a fee field resets it to zero

- **WHEN** a user empties a fee field
- **THEN** the application SHALL save 0 for that field

### Requirement: Edit and remove holdings

The application SHALL let a user change a holding's value and remove a holding inside its wallet's card, without re-adding it or clearing the portfolio.

#### Scenario: Edit a holding's value

- **WHEN** a user changes a valid non-negative value in a holding row and confirms it
- **THEN** the application SHALL save the new value, clear any previous analysis and keep the other holdings unchanged

#### Scenario: Reject an invalid edit

- **WHEN** a user enters an invalid value in a holding row
- **THEN** the application SHALL explain the error at that row, keep the saved value and allow the user to cancel the edit

#### Scenario: Remove a holding with undo

- **WHEN** a user removes a holding
- **THEN** the application SHALL remove it without a browser dialog and SHALL offer an undo action for a limited time that restores it to the same wallet

#### Scenario: Keyboard and screen reader use

- **WHEN** a user operates the edit and remove controls with a keyboard or screen reader
- **THEN** each control SHALL have an accessible name that identifies its holding and wallet

### Requirement: Clear all holdings is a deliberate action

The application SHALL keep the clear-all action out of the primary controls and SHALL require an explicit confirmation before deleting every holding in every wallet.

#### Scenario: Clear all

- **WHEN** a user chooses to clear all holdings and confirms
- **THEN** the application SHALL remove every holding and keep the wallets, their cash and fee settings

## ADDED Requirements

### Requirement: Wallet accounts

The application SHALL present each wallet as one card, like a broker account: its name and currency, its cash to invest, its four fee fields and its holdings together, stacked full width on small screens. Wallet names SHALL default to the currency code, SHALL be unique ignoring case, and SHALL be editable without changing the wallet's id. Several wallets MAY share a currency, and money SHALL never move between wallets. Users SHALL add a wallet by giving a name and an ISO currency the browser knows (never crypto), and SHALL remove a wallet only when it holds no holdings and never the last one. A new portfolio SHALL have one empty wallet in the default currency named after it. Amounts SHALL be capped at 1e12 major units and shown in the wallet's currency.

#### Scenario: Default wallet

- **WHEN** a user starts a new portfolio
- **THEN** the portfolio has one wallet with amount 0 in the default currency, named with that currency's code

#### Scenario: Two wallets in one currency

- **WHEN** a user adds a wallet named "TFSA" in the currency of an existing wallet
- **THEN** both cards exist with separate cash, fees and holdings

#### Scenario: Duplicate name

- **WHEN** a user names a wallet the same as another, ignoring case
- **THEN** the application refuses the name and keeps the saved name

#### Scenario: Remove a wallet

- **WHEN** a wallet has holdings, or is the last wallet
- **THEN** it cannot be removed

### Requirement: Holdings belong to the wallet they are added in

The application SHALL add a holding from inside a wallet's card, with that card's own symbol search and value field, and the holding SHALL belong to that wallet. When the provider's currency for the symbol differs from the wallet's currency, the application SHALL refuse the add with a message such as "AAPL trades in USD. Add it to a USD wallet." and offer one action that moves focus to an existing wallet in that currency, or creates one, and adds the holding there. It SHALL NOT create empty wallets automatically.

#### Scenario: Add inside a card

- **WHEN** a user adds a holding in a wallet's card
- **THEN** it appears in that card only

#### Scenario: Currency mismatch

- **WHEN** a symbol that trades in USD is added in a wallet whose currency is not USD
- **THEN** the application refuses it, names the symbol and currency, and offers to add it to a USD wallet

#### Scenario: Same symbol in two wallets

- **WHEN** a symbol is added in a second wallet of the same currency
- **THEN** both holdings are kept, one per wallet
