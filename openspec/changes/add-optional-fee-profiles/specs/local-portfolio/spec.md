## ADDED Requirements

### Requirement: Browser-local fee settings

The application SHALL store each portfolio's fee settings locally. Standard SHALL be the default for new and existing portfolios lacking these settings.

#### Scenario: Load a record with retired profile fields

- **WHEN** a saved portfolio contains a retired fee profile selection or broker inputs
- **THEN** the application SHALL load it, ignore the retired fields and preserve the saved Standard fee settings

#### Scenario: Load an existing portfolio

- **WHEN** a saved portfolio predates fee settings
- **THEN** the application SHALL select Standard and preserve the saved fee settings
