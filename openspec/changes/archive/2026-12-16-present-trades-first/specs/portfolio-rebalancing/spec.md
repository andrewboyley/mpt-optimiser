## ADDED Requirements

### Requirement: Faithful visible analysis inputs

The application SHALL validate visible inputs needed for analysis before starting the run and SHALL NOT substitute previously saved values for invalid visible values.

#### Scenario: Visible cash is invalid

- **WHEN** a user requests analysis while the visible cash amount is invalid
- **THEN** the application SHALL block the run, explain the error at the field and move focus to the invalid input

### Requirement: Trade-first rebalance review

The application SHALL lead a successful rebalance review with proposed orders, estimated total fees and residual cash. Each order SHALL expose its side, instrument and gross value on small screens without requiring horizontal scrolling, with fees and cash impact available and clearly distinguished.

#### Scenario: A buy relies on planned sales

- **WHEN** a proposed buy relies on net proceeds from planned sales
- **THEN** the review SHALL identify that dependency without claiming the proceeds are immediately available

#### Scenario: Allocation alone is available

- **WHEN** target weights can be calculated but no trade plan is available
- **THEN** the application SHALL clearly identify that no trade plan is available, give the reason and show an applicable next step without presenting the weights as a trade recommendation
