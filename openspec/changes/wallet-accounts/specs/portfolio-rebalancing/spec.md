## MODIFIED Requirements

### Requirement: Fee-aware cash recommendations

The application SHALL convert targets into buy and sell recommendations for the portfolio using each wallet's recorded position values (each in its own currency), its cash to invest (the value the user plans to invest before planned sale proceeds) and its own editable trade fee assumptions. Target weights SHALL be computed once across every holding in every wallet, valued in the home currency, and each wallet SHALL then be planned separately toward them. Each wallet SHALL fund only buys of its own holdings in its own currency, and sale proceeds SHALL stay in the same wallet. A symbol held in several wallets SHALL count as one asset for the weights; wallets SHALL be planned in order of total home value, largest first, then wallet id, never by name, and each SHALL plan toward the symbol's global target counting the value held and the buys planned in earlier wallets, so a shared symbol is not bought past its target. The application SHALL NOT plan transfers between wallets and SHALL NOT claim that funds can be transferred between broker accounts. It SHALL show estimated fees, trade amounts, cash impact and residual cash in each currency, with fee-inclusive and fee-exclusive amounts distinguished. Recommendations SHALL ensure purchases and fees are covered by the wallet plus net planned sale proceeds, apply each wallet's fee rate and minimum, work in each currency's minor units, and keep sales within long-only holdings.

#### Scenario: Fund buys with planned investment and net sales

- **WHEN** optimisation recommends sales and purchases and a wallet holds an amount
- **THEN** recommended purchases including fees do not exceed that wallet plus its net sale proceeds, and recommended sales do not exceed holdings

#### Scenario: Change fee assumptions

- **WHEN** the user changes an applicable buy or sell fee
- **THEN** affected cash recommendations and fee estimates update without changing the HRP weights solely because of the fee edit

#### Scenario: Each wallet uses its own money

- **WHEN** holdings and wallets span several wallets, including two in the same currency
- **THEN** each wallet's buys are funded only from that wallet's cash and sales, and the application does not claim that funds can be transferred between broker accounts

#### Scenario: A symbol in two wallets

- **WHEN** the same symbol is held in two wallets
- **THEN** the weights treat it as one asset and the later wallet does not buy past the symbol's target after the earlier wallet's buys

#### Scenario: Whole-unit currency

- **WHEN** a wallet is in a currency without decimals, such as JPY
- **THEN** every amount, fee and residual for it is a whole number of units

#### Scenario: Review a rebalance recommendation

- **WHEN** a rebalance result is shown
- **THEN** the application presents it for manual review and does not connect to a broker or place an order

### Requirement: Group trades by wallet, closest to target at every step

The application SHALL group the trades by wallet (its id, not its currency), because money cannot move between wallets, and SHALL NOT interleave trades of different wallets. The wallet whose trades together reduce the distance to target most SHALL come first; ties SHALL go to the larger home-currency trade total, then the wallet id. Within a wallet the application SHALL place at each step the trade that most reduces the distance, where distance is the sum of squared differences between current and target weights, every holding valued in the home currency through the FX rates. A buy SHALL be eligible only when its wallet can pay for it, fee included, from its starting amount plus the net proceeds of sells already placed in that wallet, so no wallet balance is negative at any step; a sell SHALL always be eligible. When no remaining buy is eligible, it SHALL place the sell that most reduces the distance. Amounts SHALL NOT change with the order. Ties within a wallet SHALL go to the larger amount, then sells before buys, and SHALL NOT depend on ticker names or the order of the inputs. Each trade SHALL name its wallet and SHALL have a step number that restarts at 1 in each wallet, shown in the table and as the first column of the CSV, with rows in the same order.

#### Scenario: A sell funds a buy

- **WHEN** a wallet cannot yet pay for a buy that a planned sale would fund
- **THEN** the sale has an earlier step than the buy

#### Scenario: Wallets are grouped

- **WHEN** the plan has ZAR and USD trades and the ZAR trades together reduce the distance more
- **THEN** all ZAR trades come before all USD trades, and each wallet's steps start at 1

#### Scenario: Names and order do not matter

- **WHEN** the same holdings are given in another order and under other ticker names
- **THEN** the trades keep the same sequence of amounts

#### Scenario: CSV order

- **WHEN** the user downloads the CSV
- **THEN** its first column is `step`, its rows are grouped by wallet and follow the step order within each, and its wallet and currency columns show the grouping

### Requirement: Say when money limits the plan

The application SHALL show one short plain note when a wallet's money cannot take its holdings to target, naming the wallet and the amount in its currency, such as "TFSA buys are limited to the R200.00 in your TFSA wallet." It SHALL show no such note when every target is reached.

#### Scenario: A wallet is short

- **WHEN** a wallet cannot fund the buys needed
- **THEN** the plan shows that note naming the wallet, in its currency

### Requirement: Readable trade table

The application SHALL present proposed trades as one section per wallet when the plan has several wallets, each with a heading naming the wallet and its currency, that wallet's totals and limit note, and a table with action, ticker, amount, estimated fee and the weight before and after. Trades SHALL be listed in the order they should be placed, each with its step number, and one short line SHALL say to place each wallet's trades in this order and that the portfolio stays as balanced as it can be if the user stops part-way. Every amount SHALL carry its currency, be right-aligned and be grouped. Totals SHALL be shown per wallet: sales, purchases, estimated fees and residual cash. The table SHALL stay a table on small screens, with every required detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount in each currency and that sales may not settle first, and SHALL NOT repeat it on each row

#### Scenario: Read the totals per wallet

- **WHEN** the plan involves more than one wallet
- **THEN** the application SHALL show a totals group for each wallet in its own currency

## ADDED Requirements

### Requirement: Sell only to fund buys in the same wallet

The application SHALL plan sells only to fund buys in the same wallet, because money cannot move between wallets. A wallet SHALL use its own cash first and sell only as much as its own buys still need, taking the most overweight holdings down first to a common level. Weights SHALL stay global across wallets. A wallet with no underweight holding to buy SHALL make no trades and keep its cash as residual. When a holding stays above target for this reason, the application SHALL show a short note naming the wallet and holding, such as "USD wallet: AAPL stays above target because its sale money could only sit as cash in this wallet."

#### Scenario: Nothing to buy in a wallet

- **WHEN** every holding in a wallet is above target
- **THEN** the wallet has no trades, its cash is residual, and the note names the holdings that stay above target

#### Scenario: Sell only what the buys need

- **WHEN** a wallet holds an overweight and an underweight symbol and its cash does not cover the buy
- **THEN** it sells only the shortfall of the overweight one, not its whole excess

### Requirement: Drop trades with a fee over 1% of their value

The application SHALL leave out any trade whose estimated fee is more than 1% of its gross value, list it as not planned with its reason, and plan again without it so that money from a dropped sell does not fund a buy. The "Fee over 1%" row flag SHALL NOT exist.

#### Scenario: Large fee share

- **WHEN** a trade's estimated fee is 1.2% of its value
- **THEN** it is not in the plan, it is named in the not-planned note, and the remaining buys are funded without its proceeds
