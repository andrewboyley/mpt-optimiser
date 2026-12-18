## MODIFIED Requirements

### Requirement: Fee-aware trade planning behind a shared interface

The planner SHALL use the fee schedule for estimated fees, funding and trade recommendations while keeping the allocation target independent of fees. Fee estimation SHALL sit behind a shared interface so that another schedule can be added without changing the planner. Fee rates and minimums SHALL default to 0 and a missing fee SHALL NOT block analysis. The application SHALL ship no broker tariff that depends on external data.

#### Scenario: Analyse with default fees

- **WHEN** a user analyses a portfolio without entering any fee
- **THEN** the application SHALL run the analysis with zero rates and minimums and show total fees of R0.00

#### Scenario: Price an order with the user's rates

- **WHEN** a user has entered a rate and minimum for each side
- **THEN** the application SHALL estimate each order's fee from those values, apply the minimum per order, and show the estimate as an estimate

#### Scenario: A schedule cannot price an order

- **WHEN** a registered schedule cannot price an order
- **THEN** the application SHALL explain why it cannot recommend a priced trade and SHALL NOT substitute other rates silently
