## ADDED Requirements

### Requirement: Rule-based trading sessions

The application SHALL derive each market's trading sessions at runtime for any requested window from the market profile's weekday mask and public holidays, with no coverage end. Shortened trading days SHALL be sessions. Resolving sessions SHALL NOT count as price verification.

#### Scenario: Window beyond any shipped data

- **WHEN** analysis requests a window in any future year
- **THEN** the application SHALL resolve sessions from the rules and SHALL NOT block for missing calendar coverage

#### Scenario: Different markets

- **WHEN** analysis runs for two markets with different holidays
- **THEN** the same alignment workflow SHALL use each market's own sessions

### Requirement: Closures detected from price data

The application SHALL treat a rule session on which no instrument has a price as an exchange closure, drop it and report it. It SHALL fail closed with a per-instrument error when a session is missing for only some instruments.

#### Scenario: Unannounced closure

- **WHEN** every instrument lacks a price on a rule session
- **THEN** the application SHALL exclude that date, name it in the result and continue

#### Scenario: Partial gap

- **WHEN** some but not all instruments lack a price on a rule session
- **THEN** the application SHALL block analysis and name the instruments and date

#### Scenario: Single instrument

- **WHEN** a single-instrument portfolio lacks a price on a rule session
- **THEN** the application SHALL block analysis and name the date
