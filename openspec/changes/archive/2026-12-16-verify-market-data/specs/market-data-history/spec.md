## ADDED Requirements

### Requirement: Independent adjusted-return verification

The project SHALL independently verify daily adjusted returns for a bounded JSE pilot set starting with ETF5IT and NPN. For each candidate source and window it SHALL record the listing identity (including dated identifier changes), provenance and dates of both sources, units, session boundary and coverage, adjustment convention, corporate-action checks, predeclared tolerances, comparison results, reviewer and verdict. A verified window SHALL cover every required XJSE session, including the boundary close, and meet the daily and compounded-return criteria against comparable independent exchange-close evidence. The record SHALL bind verification to the exact normalized observations, instrument, source, dates and method checked.

#### Scenario: Verify a complete comparable window

- **WHEN** the candidate and independent reference cover the complete requested window, pricing and action conventions agree, and each daily and compounded difference is within the recorded limits
- **THEN** the evidence records the window as verified for those candidate observations

#### Scenario: Independent evidence is incomplete

- **WHEN** the only evidence is candidate metadata, spot checks, issuer NAV or benchmark figures, incomplete corporate-action history, or an incompatible or non-independent reference and no material discrepancy is otherwise established
- **THEN** the window is recorded as unverified with the missing evidence identified

#### Scenario: Compare the documented NPN event windows

- **WHEN** the documented Yahoo NPN series is reviewed across the 1 October 2025 subdivision and the 3 December 2025 cash dividend
- **THEN** the evidence records each event separately and marks the dividend interval as a known discrepancy because the observed adjustment materially under-adjusts the confirmed gross dividend; matching event metadata does not clear the finding

#### Scenario: Reuse or revise candidate data

- **WHEN** analysis uses cached history or the provider changes prices, the effective window, or source
- **THEN** it reuses a verification only for matching source, instrument and checked observations in the exact effective window; an unresolved known discrepancy covering an included interval remains blocking until fresh independent evidence resolves it

### Requirement: Private real-input market-data pilot

The project SHALL run an operator-only local pilot using real holdings and assumptions supplied privately by the operator and permissioned market history with recorded independent verification. The pilot SHALL use the existing analysis gates and SHALL NOT require a provider network call. Private inputs, restricted series, credentials and detailed outputs SHALL stay outside tracked artifacts, shared logs, telemetry and public builds. If required inputs, independent data or permissions are absent, the project SHALL record the blocked outcome and evaluate a permissioned alternative or defer the pilot. Synthetic checks SHALL be recorded separately.

#### Scenario: Exercise the real workflow privately

- **WHEN** the operator supplies real inputs and each selected instrument has permissioned, independently verified history for the agreed window
- **THEN** the local pilot exercises holdings through portfolio analysis and trade estimates, and records a non-sensitive outcome with the effective window and evidence references

#### Scenario: Pilot evidence is unavailable

- **WHEN** a requested instrument cannot qualify, rights for private use are unresolved, or the real inputs are missing
- **THEN** the project records the blocked pilot and the next permissioned option or deferral, without substituting synthetic results or silently removing a holding

### Requirement: Independent market-data rights and publication decision

The project SHALL maintain separate decisions for technical verification, permitted private use, and public publication. Before using a source for either purpose, the project SHALL record applicable permission and restrictions for the intended collection, calculation, storage, client delivery or display, and distribution of data and derived outputs, including relevant downstream obligations. Public release SHALL also require separate explicit operator approval for the proposed deployment.

#### Scenario: Technical eligibility does not authorize release

- **WHEN** a series passes verification or the private pilot succeeds, but public rights are unconfirmed, denied, or narrower than the proposed use, or operator publication approval is absent
- **THEN** public publishing and deployment remain blocked

#### Scenario: Private-use rights are unresolved

- **WHEN** actual evaluation or pilot processing would rely on a source with no confirmed permission for that use
- **THEN** the project leaves that source out of real processing and records the blocker independently of its technical verdict

## MODIFIED Requirements

### Requirement: On-demand adjusted daily market data

The application's Yahoo retrieval path SHALL request adjusted daily history for user-entered JSE ticker identifiers only as a result of a user action and only when the intended retrieval is permitted. It SHALL validate ticker syntax and require Yahoo metadata to confirm the exact `.JO` instrument, JSE exchange, ZAc or ZAR currency, and Johannesburg IANA timezone. Requests SHALL use a fixed provider and daily range, and return normalized prices and provenance. The application SHALL surface unknown identifiers, malformed responses, and upstream unavailability without falling back to raw prices or proxy instruments. Retrieval and metadata validation SHALL NOT establish independent verification.

#### Scenario: Retrieve a user-entered JSE instrument

- **WHEN** a user makes a permitted history request for a syntactically valid ticker and Yahoo confirms the corresponding `.JO` JSE instrument and metadata
- **THEN** the application uses adjusted prices, normalizes ZAc to ZAR, and retains the source, symbol, currency, adjustment, valid date range, and retrieval time

#### Scenario: Receive a null or unusable price

- **WHEN** Yahoo returns a null latest row or omits usable adjusted data
- **THEN** the application never treats that row or raw close as an adjusted price and reports the last usable session or a data error

#### Scenario: Reject malformed or unknown identifiers

- **WHEN** a request supplies a malformed ticker or Yahoo cannot confirm the requested JSE instrument
- **THEN** malformed identifiers are rejected before an upstream call and unknown instruments return an actionable provider error

#### Scenario: Accept corporate actions and adjusted/raw divergence

- **WHEN** Yahoo reports corporate actions or adjusted closes differ from raw closes
- **THEN** retrieval continues to use only the adjusted-close series and does not reject it solely for that difference; analysis eligibility is checked separately

#### Scenario: Permission for Yahoo retrieval is absent

- **WHEN** no recorded permission covers the intended Yahoo retrieval
- **THEN** the intended local or hosted workflow does not make a Yahoo request

### Requirement: Browser reuse and refresh

The application SHALL retain structurally valid daily series in browser-local storage where available. A usable, fresh entry SHALL be reused without a network request. The application SHALL provide user-initiated refresh of the full window where retrieval is permitted, keep previously usable data when a refresh is unusable, and show the last usable session and retrieval time. A cached or refreshed series SHALL meet the independent-verification requirement for use in real-data optimisation. No shared server-side history store is required.

#### Scenario: Reuse a cached series

- **WHEN** an eligible series has been cached and a returning user requests the same market data
- **THEN** the application uses the local series without invoking the retrieval function

#### Scenario: Refresh previously adjusted observations

- **WHEN** a full refresh returns a valid series with revised historical prices
- **THEN** the application replaces the cached series as a whole and uses the revised observations for real-data optimisation only if they qualify for the effective window

#### Scenario: Refresh fails with usable stale data

- **WHEN** an upstream error or incomplete refresh prevents a current run but a cached series satisfies the lookback and overlap requirements and matches independent verification as of its earlier effective date
- **THEN** the application preserves the cached series, shows the failure and effective date, and allows stale-data optimisation only after explicit user confirmation

#### Scenario: Browser storage is unavailable

- **WHEN** the browser cannot persist a valid fetched series
- **THEN** the application can use that series for the current run if it qualifies and indicates that it could not retain it for future use

### Requirement: Sufficient common adjusted history

The application SHALL require three years of usable common daily history by default. It SHALL allow a one-year period only by explicit user choice and with adequate common observations. Analysis SHALL use ZAR and align adjusted prices by session before calculating returns. Every series consumed by real-data optimisation SHALL be independently verified for the effective window, including when using stale data with consent. The application SHALL report effective dates, observation counts, and data problems and SHALL NOT silently fill unexplained gaps, drop instruments, or shorten the requested history.

#### Scenario: Calculate in ZAR

- **WHEN** the user analyses supported JSE instruments with eligible data
- **THEN** the application normalises their prices to ZAR and calculates returns over common observation intervals

#### Scenario: Common coverage is under three years

- **WHEN** the portfolio has one year of qualifying overlapping history but does not meet the default three-year coverage
- **THEN** the default run stops with the reason and the user can explicitly choose a one-year run

#### Scenario: An asset lacks trustworthy inputs

- **WHEN** an instrument has unresolved gaps, a material adjustment problem, insufficient usable overlap, or unverified returns for the selected window
- **THEN** the application stops before allocation or trade estimates, identifies the affected series, distinguishes a known discrepancy and missing verification from coverage or freshness problems, and does not present a prior result as the requested run

#### Scenario: Stale consent cannot waive return verification

- **WHEN** the user allows stale data and the resulting effective window has an unverified series or a known discrepancy
- **THEN** the application blocks the run and explains the affected history status
