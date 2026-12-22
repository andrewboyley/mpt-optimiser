## MODIFIED Requirements

### Requirement: Sufficient common adjusted history

The application SHALL require three years of usable common daily history by default. It SHALL allow a one-year period only by explicit user choice and with adequate common observations. Analysis SHALL convert every price series into the home currency with daily FX before calculating returns, and SHALL align prices on the dates where every asset and every FX series needed has a price. The home currency SHALL default to the currency of the first wallet and be labelled "Home currency". Periods per year SHALL be derived from the data as common observations divided by window years. The application SHALL report effective dates, observation counts and data problems and SHALL NOT silently fill unexplained gaps, drop instruments, or shorten the requested history.

#### Scenario: Calculate in the home currency

- **WHEN** the user analyses holdings priced in several currencies
- **THEN** each series is converted with the daily FX series for its currency pair (`BASEQUOTE=X`) and returns are calculated over common dates

#### Scenario: Common coverage is under three years

- **WHEN** the portfolio has one year of qualifying overlapping history but does not meet the default three-year coverage
- **THEN** the default run stops with the reason and the user can explicitly choose a one-year run

#### Scenario: An asset lacks trustworthy inputs

- **WHEN** an instrument has unresolved gaps, a material adjustment problem, or insufficient usable overlap even for the selected window
- **THEN** the application stops and identifies the affected series instead of showing a partial portfolio result

## ADDED Requirements

### Requirement: Calendar-free alignment

The application SHALL use no trading calendars. Each asset's sessions are the dates the provider returned. Across assets it SHALL keep only dates where every asset has a price, SHALL compute returns from one common date to the next and SHALL NOT fill gaps. It SHALL reject an asset whose largest gap inside the window is more than 10 calendar days, naming the asset and the dates. History SHALL be stale when the latest common date is more than 4 calendar days before today in UTC; the explicit stale opt-in SHALL remain.

#### Scenario: Mixed markets

- **WHEN** an equity closed on a holiday and a cryptocurrency traded that day
- **THEN** that date is dropped and the return spans the two surrounding common dates

#### Scenario: Gap over ten days

- **WHEN** an asset has two consecutive dates more than 10 calendar days apart inside the window
- **THEN** analysis stops with a message naming the asset and both dates

#### Scenario: Stale history

- **WHEN** the latest common date is more than 4 calendar days before today in UTC
- **THEN** analysis stops with a stale error unless the user has explicitly allowed stale history

### Requirement: Data-derived annualisation

The application SHALL annualise volatility with periods per year equal to the common return observations divided by window years, in risk, charts and help text, and SHALL NOT hardcode 252.

#### Scenario: All-crypto portfolio

- **WHEN** every asset trades every calendar day
- **THEN** periods per year is about 365

### Requirement: Unadjusted label

The application SHALL label a holding "unadjusted" in results when its history uses close instead of adjusted close.

#### Scenario: Symbol without adjusted close

- **WHEN** a holding's history is unadjusted
- **THEN** the analysis results show "unadjusted" for it

## REMOVED Requirements

### Requirement: Rule-based trading sessions

**Reason**: Calendars need a maintainer and do not exist for crypto or FX.
**Migration**: Calendar-free alignment on provider dates.

### Requirement: Closures detected from price data

**Reason**: Without calendars there are no expected sessions to detect closures against.
**Migration**: Only common dates are used; the 10-day gap guard rejects data holes.
