## MODIFIED Requirements

### Requirement: On-demand adjusted daily market data

The application SHALL retrieve daily Yahoo Finance history for any user-entered symbol that Yahoo prices daily, whether an equity, ETF, fund, cryptocurrency, currency pair, index or future, only as a result of a user action. It SHALL validate symbol syntax and require the chart metadata to confirm the exact symbol and to carry a currency and an instrument type. Requests SHALL use a fixed provider and daily range, and return normalised prices (sub-unit quotes such as GBp, ZAc and ILA converted to the major currency) and provenance including currency, exchange and type. It SHALL use adjusted close when present and close otherwise, and SHALL record which. The application SHALL surface unknown symbols, malformed responses and upstream unavailability without falling back to proxy instruments.

#### Scenario: Retrieve a user-entered symbol
- **WHEN** a user requests history for a syntactically valid symbol and the chart metadata confirms it
- **THEN** the application returns prices in the major currency and retains the provider, symbol, currency, exchange, type, adjustment, valid date range and retrieval time

#### Scenario: Sub-unit quote
- **WHEN** Yahoo reports a sub-unit currency such as GBp
- **THEN** prices are divided into the major currency and the series reports the major currency

#### Scenario: No adjusted close
- **WHEN** a symbol has no adjusted close
- **THEN** the application uses close and marks the series as unadjusted

#### Scenario: Reject malformed or unknown symbols
- **WHEN** a request supplies a malformed symbol, or the metadata does not confirm the requested symbol or lacks a currency or type
- **THEN** malformed symbols are rejected before an upstream call and unknown symbols return an actionable provider error

#### Scenario: Accept corporate actions and adjusted/raw divergence
- **WHEN** Yahoo reports corporate actions or adjusted closes differ from raw closes
- **THEN** the application continues to use the adjusted series and does not reject it solely for that difference

### Requirement: Sufficient common adjusted history

The application SHALL require three years of usable common daily history by default. It SHALL allow a one-year period only by explicit user choice and with adequate common observations. Until multi-currency alignment exists, analysis SHALL run only when every holding and wallet shares one currency, SHALL calculate in that currency and SHALL align prices by session before calculating returns. The application SHALL report effective dates, observation counts and data problems and SHALL NOT silently fill unexplained gaps, drop instruments, or shorten the requested history.

#### Scenario: Calculate in the portfolio currency
- **WHEN** the user analyses holdings and wallets that all share one currency
- **THEN** the application calculates returns over common observation intervals in that currency

#### Scenario: Mixed currencies
- **WHEN** holdings and wallets do not all share one currency
- **THEN** the application stops before any request with "Mixed currencies need the next update"

#### Scenario: Common coverage is under three years
- **WHEN** the portfolio has one year of qualifying overlapping history but does not meet the default three-year coverage
- **THEN** the default run stops with the reason and the user can explicitly choose a one-year run

#### Scenario: An asset lacks trustworthy inputs
- **WHEN** an instrument has unresolved gaps, a material adjustment problem, or insufficient usable overlap even for the selected window
- **THEN** the application stops and identifies the affected series instead of showing a partial portfolio result

### Requirement: Rule-based trading sessions
The application SHALL derive trading sessions at runtime for any requested window from an interim calendar of weekdays and public holidays, with no coverage end, until calendar-free alignment replaces it. Shortened trading days SHALL be sessions. Resolving sessions SHALL NOT count as price verification.

#### Scenario: Window beyond any shipped data
- **WHEN** analysis requests a window in any future year
- **THEN** the application SHALL resolve sessions from the rules and SHALL NOT block for missing calendar coverage

## ADDED Requirements

### Requirement: Symbol search as you type

The application SHALL offer symbol search through `/api/search`, which proxies Yahoo symbol search with fuzzy matching. Each row SHALL show symbol, name, exchange and type. Responses SHALL be cacheable for one day per query. Queries SHALL be short and carry no portfolio data. When search fails or is throttled, a typed symbol SHALL still be accepted and validated when it is added.

#### Scenario: Search returns rows
- **WHEN** a user types part of a name or symbol
- **THEN** the application shows rows as `SYMBOL — Name · Exchange · Type`

#### Scenario: Search is unavailable
- **WHEN** search fails
- **THEN** the user can still type a symbol and add it, and an unconfirmed symbol fails with a clear message

### Requirement: Daily FX series

The application SHALL load a daily FX series for a currency pair through `/api/fx` and cache it in browser storage under its own key. Nothing in this change converts prices with it.

#### Scenario: Load and reuse an FX series
- **WHEN** a pair is requested twice within the cache lifetime
- **THEN** the second request is served from browser storage
