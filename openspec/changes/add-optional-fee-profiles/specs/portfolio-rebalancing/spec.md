## ADDED Requirements

### Requirement: Fee-aware trade planning behind a shared interface

The planner SHALL use the fee schedule for estimated fees, funding and trade recommendations while keeping the allocation target independent of fees. Fee estimation SHALL sit behind a shared interface so that another schedule can be added without changing the planner. The application SHALL ship no broker tariff that depends on external data.

#### Scenario: Price an order with the user's rates

- **WHEN** a user has entered a rate and minimum for each side
- **THEN** the application SHALL estimate each order's fee from those values, apply the minimum per order, and show the estimate as an estimate

#### Scenario: A schedule cannot price an order

- **WHEN** a registered schedule cannot price an order
- **THEN** the application SHALL explain why it cannot recommend a priced trade and SHALL NOT substitute other rates silently

### Requirement: Review the cost and projected allocation

The application SHALL show estimated fees and residual cash for the recommended trades alongside the current, target and projected weights and the remaining allocation gaps. The planner SHALL use fees when checking affordability and SHALL NOT exclude an otherwise eligible trade solely because of its estimated fee percentage.

#### Scenario: A change in fees affects purchasing power

- **WHEN** different fee settings change which purchases can be funded for the same holdings, cash and targets
- **THEN** the planner SHALL size purchases using the applicable fees and available funding, and the application SHALL show the resulting costs and allocation gaps without changing the target weights
