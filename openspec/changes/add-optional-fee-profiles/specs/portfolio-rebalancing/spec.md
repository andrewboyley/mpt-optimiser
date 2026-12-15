## ADDED Requirements

### Requirement: Optional broker fee estimation

The planner SHALL use the selected fee profile for estimated fees, funding and trade recommendations while keeping the allocation target independent of fees. The EasyEquities profile SHALL use a reviewed, versioned tariff for standard market orders in one ZAR or TFSA wallet, assuming every holding is a qualifying ETF and stating that assumption briefly.

#### Scenario: Price a supported ETF order

- **WHEN** a user selects EasyEquities and chooses a ZAR or TFSA wallet
- **THEN** the application SHALL estimate brokerage, settlement, investor-protection charges and applicable VAT, apply the brokerage minimum per applicable order, and show the source, version and review date

#### Scenario: An order or tariff is unsupported

- **WHEN** the selected profile cannot load a valid tariff or cannot price an order
- **THEN** the application SHALL explain why it cannot recommend a priced trade and SHALL offer an explicit switch to Standard without silently substituting rates

### Requirement: Review the cost and projected allocation

The application SHALL show estimated fees and residual cash for the recommended trades alongside the current, target and projected weights and the remaining allocation gaps. The planner SHALL use fees when checking affordability and SHALL NOT exclude an otherwise eligible trade solely because of its estimated fee percentage.

#### Scenario: A change in fees affects purchasing power

- **WHEN** a different fee profile changes which purchases can be funded for the same holdings, cash and targets
- **THEN** the planner SHALL size purchases using the applicable fees and available funding, and the application SHALL show the resulting costs and allocation gaps without changing the target weights
