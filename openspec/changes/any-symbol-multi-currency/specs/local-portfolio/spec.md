## MODIFIED Requirements

### Requirement: Browser-local portfolio records

The application SHALL let users manage one portfolio's holdings (each with its provider symbol, currency, exchange and type), wallets (one `{ currency, amount }` per currency, defaulting to one empty wallet) and fee settings per currency in their browser without account selection or account-specific eligibility checks. It SHALL keep records and results local and request confirmation before replacing or clearing holdings.

#### Scenario: Reload the portfolio

- **WHEN** a user saves holdings, wallets and fee settings and reloads in the same browser
- **THEN** the single portfolio's saved records remain available

#### Scenario: Migrate an earlier JSE record

- **WHEN** a saved portfolio has bare tickers and `cashToInvest`
- **THEN** the application loads each ticker as the `.JO` symbol in ZAR, turns `cashToInvest` into the ZAR wallet and the single fee set into the ZAR fees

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
- **THEN** outbound requests contain only market-data parameters and exclude account details, position amounts, wallets, fees, and results

### Requirement: Holdings CSV compatibility

The application SHALL export holdings as `symbol,currency,value` and import that format, the earlier `ticker,value` and the legacy ticker-indexed `amount` formats. Earlier formats are JSE data and SHALL be migrated as bare tickers to `.JO` symbols in ZAR. It SHALL validate the complete import before replacing records. Wallets and fees are not part of the CSV.

#### Scenario: Import and export existing holdings

- **WHEN** a user imports a valid supported-format file, confirms the replacement, and exports the portfolio
- **THEN** the downloaded CSV contains each symbol, currency and value

#### Scenario: Reject invalid rows without partial replacement

- **WHEN** a CSV contains an invalid or negative amount, an invalid symbol or currency, or conflicting duplicate rows
- **THEN** the application identifies the validation problem and leaves saved holdings unchanged

### Requirement: Browser-local fee settings

The application SHALL store fee settings locally for each currency in use by a wallet or holding: buy rate, buy minimum, sell rate and sell minimum, each defaulting to 0. Standard SHALL be the default for new and existing portfolios lacking these settings.

#### Scenario: Load a record with retired profile fields

- **WHEN** a saved portfolio contains a retired fee profile selection or broker inputs
- **THEN** the application SHALL load it, ignore the retired fields and preserve the saved Standard fee settings

#### Scenario: New currency has zero fees

- **WHEN** a currency enters use
- **THEN** its buy rate, buy minimum, sell rate and sell minimum SHALL each be 0

#### Scenario: Clearing a fee field resets it to zero

- **WHEN** a user empties a fee field
- **THEN** the application SHALL save 0 for that field

### Requirement: Clear all holdings is a deliberate action

The application SHALL keep the clear-all action out of the primary controls and SHALL require an explicit confirmation before deleting every holding.

#### Scenario: Clear all

- **WHEN** a user chooses to clear all holdings and confirms
- **THEN** the application SHALL remove every holding and keep wallets and fee settings

## ADDED Requirements

### Requirement: Wallets

The application SHALL let users hold one wallet per currency, each `{ currency, amount }`, replacing "Cash to invest". Users SHALL be able to add a wallet in any ISO currency the browser knows and remove one, but SHALL NOT remove the last wallet. Crypto SHALL NOT be a wallet currency. The application SHALL add an empty wallet automatically for every holding currency that has none, and SHALL NOT remove a wallet whose currency is still held. Amounts SHALL be capped at 1e12 major units.

#### Scenario: Default wallet

- **WHEN** a user starts a new portfolio
- **THEN** the portfolio has one wallet with amount 0 in the default currency

#### Scenario: Holding in a new currency

- **WHEN** a user adds a holding whose currency has no wallet
- **THEN** an empty wallet in that currency appears and cannot be removed while the currency is held

#### Scenario: Remove the last wallet

- **WHEN** only one wallet remains
- **THEN** it cannot be removed

### Requirement: Amounts show their currency

The application SHALL show every money amount with its currency using the browser's currency formatting and that currency's own number of decimals, with table amounts right-aligned. CSV files keep plain numbers.

#### Scenario: Zero-decimal currency

- **WHEN** an amount is shown in JPY
- **THEN** it has no decimals
