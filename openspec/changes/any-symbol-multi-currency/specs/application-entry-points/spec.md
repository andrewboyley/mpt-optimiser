## ADDED Requirements

### Requirement: Market-agnostic shared code

Shared application code SHALL NOT name a market, currency or provider. `npm run lint:market` SHALL fail on `ZAR`, `JSE`, `.JO`, `Johannesburg`, `JNB`, `ZAc` or `yahoo` outside the provider adapter, the default wallet in `src/defaults.ts`, the one-time legacy migration and the interim calendar that calendar-free alignment removes. The page title, description, structured data and README SHALL describe rebalancing across markets and currencies.

#### Scenario: A market literal in shared code

- **WHEN** a shared module contains one of the listed literals
- **THEN** `lint:market` fails and names the file and line
