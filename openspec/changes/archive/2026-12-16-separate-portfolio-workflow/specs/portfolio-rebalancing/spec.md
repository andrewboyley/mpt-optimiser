## ADDED Requirements

### Requirement: Analysis input consistency

The application SHALL calculate each analysis from a single snapshot of its inputs and SHALL display its result only if that snapshot is still current.

#### Scenario: A portfolio import completes during analysis

- **WHEN** a portfolio import replaces holdings or changes analysis inputs while an analysis is awaiting history
- **THEN** that run SHALL neither use the new inputs nor publish a result for the superseded portfolio

#### Scenario: A run can be retried with stale history

- **WHEN** a run fails for a reason eligible for stale retry
- **THEN** the application SHALL offer that retry based on the failure reason independently of its wording and SHALL preserve existing verification and consent rules
