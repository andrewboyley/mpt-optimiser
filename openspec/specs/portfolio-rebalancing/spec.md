## Purpose

Define how the application calculates long-only portfolio weights and recommends trades within the user's available ZAR cash.

## Requirements

### Requirement: Local long-only HRP weights

The application SHALL calculate hierarchical risk parity weights in the browser from common, validated adjusted return observations. It SHALL use portfolio transaction fees only for trade estimates, produce non-negative weights summing to one for supported inputs, and explain when invalid data prevents an allocation.

#### Scenario: Optimise a valid multi-asset portfolio
- **WHEN** the portfolio has two or more instruments with sufficient well-conditioned common history
- **THEN** the application produces long-only weights from HRP, with weights summing to one within numerical tolerance

#### Scenario: Optimise a single supported holding
- **WHEN** one instrument has valid history for the selected analysis period
- **THEN** the application assigns it a 100% weight

### Requirement: Fee-aware cash recommendations

The application SHALL convert targets into buy and sell recommendations for the single portfolio using its recorded position values, one `cashToInvest` amount (the value the user plans to invest before planned sale proceeds), and editable trade fee assumptions. It SHALL show estimated fees, trade amounts, ZAR cash impact, and residual cash, with fee-inclusive and fee-exclusive amounts distinguished. Recommendations SHALL ensure purchases and fees are covered by `cashToInvest` plus net planned sale proceeds, respect supported trade minimums and rounding, and keep sales within long-only holdings.

#### Scenario: Fund buys with planned investment and net sales
- **WHEN** optimisation recommends sales and purchases and the user supplies `cashToInvest`
- **THEN** recommended purchases including fees do not exceed `cashToInvest` plus net sale proceeds, and recommended sales do not exceed holdings

#### Scenario: Change fee assumptions
- **WHEN** the user changes an applicable buy or sell fee
- **THEN** affected cash recommendations and fee estimates update without changing the HRP weights solely because of the fee edit

#### Scenario: Calculate for the single portfolio
- **WHEN** the user analyses the portfolio
- **THEN** recommendations and cash checks use ZAR and do not claim that funds can be transferred between broker accounts

#### Scenario: Review a rebalance recommendation
- **WHEN** a rebalance result is shown
- **THEN** the application presents it for manual review and does not connect to a broker or place an order
