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
