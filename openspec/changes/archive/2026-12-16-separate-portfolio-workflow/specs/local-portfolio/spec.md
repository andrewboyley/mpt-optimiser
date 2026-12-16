## ADDED Requirements

### Requirement: Validated local portfolio persistence

The application SHALL validate stored portfolio values before using them and report persistence failures without claiming a successful save.

#### Scenario: A stored instrument has the wrong type

- **WHEN** a saved holding has an instrument identifier that is not a string
- **THEN** the application SHALL reject the invalid record without treating the identifier as a string or overwriting the record merely because validation failed

#### Scenario: A save fails

- **WHEN** browser storage rejects a portfolio write
- **THEN** the application SHALL report that the change was not saved and SHALL preserve the prior stored record
