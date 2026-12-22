## Purpose

Define how the application retrieves, caches, and validates adjusted daily JSE prices for portfolio analysis.

## Requirements

### Requirement: On-demand adjusted daily market data

The application SHALL retrieve adjusted daily Yahoo Finance history for user-entered JSE ticker identifiers only as a result of a user action. It SHALL validate ticker syntax and require Yahoo metadata to confirm the exact `.JO` instrument, JSE exchange, ZAc or ZAR currency, and Johannesburg IANA timezone. Requests SHALL use a fixed provider and daily range, and return normalized prices and provenance. The application SHALL surface unknown identifiers, malformed responses, and upstream unavailability without falling back to raw prices or proxy instruments.

#### Scenario: Retrieve a user-entered JSE instrument

- **WHEN** a user requests history for a syntactically valid ticker and Yahoo confirms the corresponding `.JO` JSE instrument and metadata
- **THEN** the application uses adjusted prices, normalizes ZAc to ZAR, and retains the source, symbol, currency, adjustment, valid date range, and retrieval time

#### Scenario: Receive a null or unusable price

- **WHEN** Yahoo returns a null latest row or omits usable adjusted data
- **THEN** the application never treats that row or raw close as an adjusted price and reports the last usable session or a data error

#### Scenario: Reject malformed or unknown identifiers

- **WHEN** a request supplies a malformed ticker or Yahoo cannot confirm the requested JSE instrument
- **THEN** malformed identifiers are rejected before an upstream call and unknown instruments return an actionable provider error

#### Scenario: Accept corporate actions and adjusted/raw divergence

- **WHEN** Yahoo reports corporate actions or adjusted closes differ from raw closes
- **THEN** the application continues to use only the adjusted-close series and does not reject it solely for that difference

### Requirement: Browser reuse and refresh

The application SHALL retain validated daily series in browser-local storage where available. A usable, fresh entry SHALL be reused without a network request. The application SHALL provide user-initiated refresh of the full window, keep previously usable data when a refresh is unusable, and show the last usable session and retrieval time. No shared server-side history store is required.

#### Scenario: Reuse a cached series

- **WHEN** an eligible series has been cached and a returning user requests the same market data
- **THEN** the application uses the local series without invoking the retrieval function

#### Scenario: Refresh previously adjusted observations

- **WHEN** a full refresh returns a valid series with revised historical prices
- **THEN** the application replaces the cached series as a whole and uses the revised observations

#### Scenario: Refresh fails with usable stale data

- **WHEN** an upstream error or incomplete refresh prevents a current run but a cached series satisfies the lookback and overlap requirements as of its earlier date
- **THEN** the application preserves the cached series, shows the failure and effective date, and allows stale-data optimisation only after explicit user confirmation

#### Scenario: Browser storage is unavailable

- **WHEN** the browser cannot persist a valid fetched series
- **THEN** the application can use that series for the current run and indicates that it could not retain it for future use

### Requirement: Sufficient common adjusted history

The application SHALL require three years of usable common daily history by default. It SHALL allow a one-year period only by explicit user choice and with adequate common observations. Analysis SHALL use ZAR and align adjusted prices by session before calculating returns. The application SHALL report effective dates, observation counts, and data problems and SHALL NOT silently fill unexplained gaps, drop instruments, or shorten the requested history.

#### Scenario: Calculate in ZAR

- **WHEN** the user analyses supported JSE instruments
- **THEN** the application normalises their prices to ZAR and calculates returns over common observation intervals

#### Scenario: Common coverage is under three years

- **WHEN** the portfolio has one year of qualifying overlapping history but does not meet the default three-year coverage
- **THEN** the default run stops with the reason and the user can explicitly choose a one-year run

#### Scenario: An asset lacks trustworthy inputs

- **WHEN** an instrument has unresolved gaps, a material adjustment problem, or insufficient usable overlap even for the selected window
- **THEN** the application stops and identifies the affected series instead of showing a partial portfolio result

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
