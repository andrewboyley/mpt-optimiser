## Purpose

Define how users manage a single ZAR portfolio in their browser, including holdings import and export and accessibility.

## Requirements

### Requirement: Browser-local portfolio records

The application SHALL let users manage one ZAR portfolio's holdings, a single `cashToInvest` amount (the value they plan to invest before planned sale proceeds), and fee settings in their browser without account selection or account-specific eligibility checks. It SHALL keep records and results local and request confirmation before replacing or clearing holdings.

#### Scenario: Reload the portfolio

- **WHEN** a user saves holdings, `cashToInvest`, and fee settings and reloads in the same browser
- **THEN** the single portfolio's saved records remain available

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
- **THEN** outbound requests contain only market-data parameters and exclude account details, position amounts, cash, fees, and results

### Requirement: Holdings CSV compatibility

The application SHALL support importing the current `ticker,value` and legacy ticker-indexed `amount` holdings CSV formats into the portfolio. It SHALL validate the complete import before replacing records and SHALL export holdings as `ticker,value` in ZAR.

#### Scenario: Import and export existing holdings

- **WHEN** a user imports a valid supported-format file, confirms the replacement, and exports the portfolio
- **THEN** the downloaded CSV contains the portfolio's tickers and cash values in the current format

#### Scenario: Reject invalid rows without partial replacement

- **WHEN** a CSV contains an invalid or negative amount, an unsupported instrument, or conflicting duplicate rows
- **THEN** the application identifies the validation problem and leaves saved holdings unchanged

### Requirement: Accessible and responsive workflow

The application SHALL provide labelled, keyboard-operable controls and readable status and validation messages for portfolio editing, import and export, price retrieval, and optimisation on mobile and desktop layouts.

#### Scenario: Complete the workflow using a keyboard

- **WHEN** a user navigates with a keyboard at a narrow viewport
- **THEN** they can edit a portfolio, request prices and optimisation, and read results or actionable errors without requiring a pointer

### Requirement: Browser-local fee settings

The application SHALL store each portfolio's fee settings locally. Standard SHALL be the default for new and existing portfolios lacking these settings.

#### Scenario: Load a record with retired profile fields

- **WHEN** a saved portfolio contains a retired fee profile selection or broker inputs
- **THEN** the application SHALL load it, ignore the retired fields and preserve the saved Standard fee settings

#### Scenario: Load an existing portfolio

- **WHEN** a saved portfolio predates fee settings
- **THEN** the application SHALL select Standard and preserve the saved fee settings

### Requirement: Validated local portfolio persistence

The application SHALL validate stored portfolio values before using them and report persistence failures without claiming a successful save.

#### Scenario: A stored instrument has the wrong type

- **WHEN** a saved holding has an instrument identifier that is not a string
- **THEN** the application SHALL reject the invalid record without treating the identifier as a string or overwriting the record merely because validation failed

#### Scenario: A save fails

- **WHEN** browser storage rejects a portfolio write
- **THEN** the application SHALL report that the change was not saved and SHALL preserve the prior stored record

### Requirement: Edit and remove holdings

The application SHALL let a user change a holding's value and remove a holding from the holdings list, without re-adding it or clearing the portfolio.

#### Scenario: Edit a holding's value

- **WHEN** a user changes a valid non-negative value in a holding row and confirms it
- **THEN** the application SHALL save the new value, clear any previous analysis and keep the other holdings unchanged

#### Scenario: Reject an invalid edit

- **WHEN** a user enters an invalid value in a holding row
- **THEN** the application SHALL explain the error at that row, keep the saved value and allow the user to cancel the edit

#### Scenario: Remove a holding with undo

- **WHEN** a user removes a holding
- **THEN** the application SHALL remove it without a browser dialog and SHALL offer an undo action for a limited time

#### Scenario: Keyboard and screen reader use

- **WHEN** a user operates the edit and remove controls with a keyboard or screen reader
- **THEN** each control SHALL have an accessible name that identifies its holding

### Requirement: Clear all holdings is a deliberate action

The application SHALL keep the clear-all action out of the primary controls and SHALL require an explicit confirmation before deleting every holding.

#### Scenario: Clear all

- **WHEN** a user chooses to clear all holdings and confirms
- **THEN** the application SHALL remove every holding and keep cash and fee settings
