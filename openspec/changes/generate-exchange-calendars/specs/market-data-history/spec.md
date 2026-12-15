## ADDED Requirements

### Requirement: Exchange trading calendar resolution

The application SHALL resolve daily trading sessions from a maintained calendar source by supported exchange and exchange-local date range. It SHALL use the applicable calendar revision, including known official closure corrections, and establish coverage for the full alignment window and the preceding session needed to calculate its first return. It SHALL NOT infer sessions from weekdays or treat successful calendar resolution as price verification.

#### Scenario: Resolve sessions for different exchanges

- **WHEN** analysis requests dates for either of two supported exchanges with different holiday schedules
- **THEN** the same alignment workflow SHALL use the session dates for the requested exchange, including shortened trading days as sessions

#### Scenario: The calendar source is unavailable

- **WHEN** the calendar source cannot respond and a still-valid generated calendar for the same exchange covers the full requested window and required preceding session
- **THEN** the application MAY use that calendar under the same coverage and price-verification rules

#### Scenario: A calendar revision changes a session

- **WHEN** an available calendar revision incorporates a closure correction that conflicts with a cached session
- **THEN** the application SHALL use the corrected calendar or block analysis if corrected coverage cannot be established

#### Scenario: An exchange is unsupported or calendar coverage is incomplete

- **WHEN** the source does not support the exchange or neither source nor valid cache covers the requested window and required preceding session
- **THEN** the application SHALL block the affected analysis, identify the exchange and explain the missing support or dates, while keeping portfolio editing available
