## MODIFIED Requirements

### Requirement: Browser-local fee settings

The application SHALL store each portfolio's fee settings locally. Standard SHALL be the default for new and existing portfolios lacking these settings, and the buy and sell rates and minimums SHALL default to 0.

#### Scenario: Load a record with retired profile fields

- **WHEN** a saved portfolio contains a retired fee profile selection or broker inputs
- **THEN** the application SHALL load it, ignore the retired fields and preserve the saved Standard fee settings

#### Scenario: Load an existing portfolio

- **WHEN** a saved portfolio predates fee settings
- **THEN** the application SHALL select Standard and preserve the saved fee settings

#### Scenario: New portfolio has zero fees

- **WHEN** a user starts a new portfolio
- **THEN** the buy rate, buy minimum, sell rate and sell minimum SHALL each be 0 and shown as 0

#### Scenario: Saved record without fees loads as zero

- **WHEN** a saved portfolio lacks any fee field
- **THEN** the application SHALL load it with 0 for each missing field and keep the fields it has

#### Scenario: Clearing a fee field resets it to zero

- **WHEN** a user empties a fee field
- **THEN** the application SHALL save 0 for that field

