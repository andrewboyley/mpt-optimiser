## MODIFIED Requirements

### Requirement: Fee-aware cash recommendations

The application SHALL convert targets into buy and sell recommendations for the single portfolio using its recorded position values, the wallet amount (the value the user plans to invest before planned sale proceeds) and editable trade fee assumptions for the portfolio's currency. Until per-wallet planning exists, the planner SHALL run only when every holding and wallet shares one currency. It SHALL show estimated fees, trade amounts, cash impact and residual cash in that currency, with fee-inclusive and fee-exclusive amounts distinguished. Recommendations SHALL ensure purchases and fees are covered by the wallet plus net planned sale proceeds, respect supported trade minimums and rounding, and keep sales within long-only holdings.

#### Scenario: Fund buys with planned investment and net sales
- **WHEN** optimisation recommends sales and purchases and the wallet holds an amount
- **THEN** recommended purchases including fees do not exceed the wallet plus net sale proceeds, and recommended sales do not exceed holdings

#### Scenario: Change fee assumptions
- **WHEN** the user changes an applicable buy or sell fee
- **THEN** affected cash recommendations and fee estimates update without changing the HRP weights solely because of the fee edit

#### Scenario: Calculate for one currency
- **WHEN** the user analyses a portfolio whose holdings and wallets all share one currency, such as all USD
- **THEN** recommendations and cash checks use that currency and do not claim that funds can be transferred between broker accounts

#### Scenario: Mixed currencies
- **WHEN** holdings and wallets do not share one currency
- **THEN** the application shows "Mixed currencies need the next update" and plans nothing

#### Scenario: Review a rebalance recommendation
- **WHEN** a rebalance result is shown
- **THEN** the application presents it for manual review and does not connect to a broker or place an order

### Requirement: Faithful visible analysis inputs

The application SHALL validate visible inputs needed for analysis before starting the run and SHALL NOT substitute previously saved values for invalid visible values.

#### Scenario: Visible wallet amount is invalid

- **WHEN** a user requests analysis while a visible wallet amount is invalid
- **THEN** the application SHALL block the run, explain the error at the field and move focus to the invalid input
