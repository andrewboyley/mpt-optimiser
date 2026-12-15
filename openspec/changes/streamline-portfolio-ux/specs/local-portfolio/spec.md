## ADDED Requirements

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
