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

### Requirement: Faithful visible analysis inputs

The application SHALL validate visible inputs needed for analysis before starting the run and SHALL NOT substitute previously saved values for invalid visible values.

#### Scenario: Visible cash is invalid

- **WHEN** a user requests analysis while the visible cash amount is invalid
- **THEN** the application SHALL block the run, explain the error at the field and move focus to the invalid input

### Requirement: Trade-first rebalance review

The application SHALL lead a successful rebalance review with proposed orders, estimated total fees and residual cash. Each order SHALL expose its side, instrument and gross value on small screens without requiring horizontal scrolling, with fees and cash impact available and clearly distinguished.

#### Scenario: A buy relies on planned sales

- **WHEN** a proposed buy relies on net proceeds from planned sales
- **THEN** the review SHALL identify that dependency without claiming the proceeds are immediately available

#### Scenario: Allocation alone is available

- **WHEN** target weights can be calculated but no trade plan is available
- **THEN** the application SHALL clearly identify that no trade plan is available, give the reason and show an applicable next step without presenting the weights as a trade recommendation

### Requirement: Analysis input consistency

The application SHALL calculate each analysis from a single snapshot of its inputs and SHALL display its result only if that snapshot is still current.

#### Scenario: A portfolio import completes during analysis

- **WHEN** a portfolio import replaces holdings or changes analysis inputs while an analysis is awaiting history
- **THEN** that run SHALL neither use the new inputs nor publish a result for the superseded portfolio

#### Scenario: A run can be retried with stale history

- **WHEN** a run fails for a reason eligible for stale retry
- **THEN** the application SHALL offer that retry based on the failure reason independently of its wording and SHALL preserve existing verification and consent rules

### Requirement: Readable trade table

The application SHALL present proposed trades as one table with action, ticker, amount, estimated fee and the weight before and after. Sells SHALL come first. A totals row SHALL show total sales, total purchases, estimated fees and residual cash. Amounts SHALL be right-aligned and grouped. The table SHALL stay a table on small screens, with every required detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount and that sales may not settle first, and SHALL NOT repeat it on each row

### Requirement: Take the trades

The application SHALL let a user copy the trades as plain text and download them as CSV, and SHALL move focus to the trades after a successful analysis.

#### Scenario: Copy trades

- **WHEN** a user chooses Copy trades
- **THEN** the application SHALL copy one line per trade with side, ticker and amount, and confirm that it copied

### Requirement: Show only what the user needs to act

The application SHALL omit explanatory text and controls that do not help the user enter holdings, run an analysis or act on the trades. Detail that some users need SHALL sit behind a tooltip or toggletip. Stale history SHALL be a visible status, not an error, when the user can still proceed.

#### Scenario: First visit

- **WHEN** a user opens the application with no holdings
- **THEN** the application SHALL show holdings entry first, then cash, then the analyse action, with fee settings collapsed

#### Scenario: Stale history is allowed

- **WHEN** only stale history is available and the user may proceed
- **THEN** the application SHALL show a stale status and the proceed action without presenting an error
