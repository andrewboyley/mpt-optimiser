## ADDED Requirements

### Requirement: Browser-local fee profile selection

The application SHALL store each portfolio's selected fee profile and profile inputs locally. Standard SHALL remain the default for new and existing portfolios lacking these settings.

#### Scenario: Switch profiles without losing inputs

- **WHEN** a user switches from Standard to EasyEquities and then back, including across a reload
- **THEN** the application SHALL restore the previous Standard rates and minimums and SHALL retain the selected fee profile across reloads

#### Scenario: Load an existing portfolio

- **WHEN** a saved portfolio predates fee profiles
- **THEN** the application SHALL select Standard and preserve the saved fee settings
