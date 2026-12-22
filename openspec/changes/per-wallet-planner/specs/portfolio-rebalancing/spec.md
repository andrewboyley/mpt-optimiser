## MODIFIED Requirements

### Requirement: Fee-aware cash recommendations

The application SHALL convert targets into buy and sell recommendations for the single portfolio using its recorded position values (each in its own currency), its wallets (one amount per currency, the value the user plans to invest before planned sale proceeds) and editable trade fee assumptions per currency. Each wallet SHALL fund only buys in its own currency, and sale proceeds SHALL stay in the wallet of the same currency. The application SHALL NOT plan transfers between wallets and SHALL NOT claim that funds can be transferred between broker accounts. It SHALL show estimated fees, trade amounts, cash impact and residual cash in each currency, with fee-inclusive and fee-exclusive amounts distinguished. Recommendations SHALL ensure purchases and fees are covered by the wallet plus net planned sale proceeds, apply each currency's fee rate and minimum, work in each currency's minor units, and keep sales within long-only holdings.

#### Scenario: Fund buys with planned investment and net sales

- **WHEN** optimisation recommends sales and purchases and a wallet holds an amount
- **THEN** recommended purchases including fees do not exceed that wallet plus its net sale proceeds, and recommended sales do not exceed holdings

#### Scenario: Change fee assumptions

- **WHEN** the user changes an applicable buy or sell fee
- **THEN** affected cash recommendations and fee estimates update without changing the HRP weights solely because of the fee edit

#### Scenario: Each currency uses its own money

- **WHEN** holdings and wallets span several currencies
- **THEN** each currency's buys are funded only from that currency's wallet and sales, and the application does not claim that funds can be transferred between broker accounts

#### Scenario: Whole-unit currency

- **WHEN** a wallet is in a currency without decimals, such as JPY
- **THEN** every amount, fee and residual for it is a whole number of units

#### Scenario: Review a rebalance recommendation

- **WHEN** a rebalance result is shown
- **THEN** the application presents it for manual review and does not connect to a broker or place an order

### Requirement: Allocate short money to the most underweight holdings

When a currency's money cannot fund every buy, the application SHALL spend it on the holdings that are furthest below target first, so that the remaining shortfalls are equal and as small as that money allows (water-filling), which minimises the sum of squared deviations from the target weights within that currency. Buy fees, including each currency's rate and minimum, SHALL count against the money, amounts SHALL respect the currency's minor unit, and a buy whose fee is not below its value SHALL be left out. The result SHALL NOT depend on ticker names or the order of the inputs.

#### Scenario: Short wallet

- **WHEN** a ZAR wallet holds R300 and two ZAR holdings are R60 and R300 below target
- **THEN** the plan buys R30 and R270, so both are R30 short, and not R60 and R240 in ticker order

#### Scenario: Names and order do not matter

- **WHEN** the same holdings are given in another order and under other ticker names
- **THEN** every holding receives the same amount

#### Scenario: Not worth a fee

- **WHEN** a buy's fee is at least its value
- **THEN** the application does not plan that buy

### Requirement: Group trades by wallet, closest to target at every step

The application SHALL group the trades by wallet (currency), because money cannot move between wallets, and SHALL NOT interleave trades of different wallets. The wallet whose trades together reduce the distance to target most SHALL come first; ties SHALL go to the larger home-currency trade total, then the currency code. Within a wallet the application SHALL place at each step the trade that most reduces the distance, where distance is the sum of squared differences between current and target weights, every holding valued in the home currency through the FX rates. A buy SHALL be eligible only when its wallet can pay for it, fee included, from its starting amount plus the net proceeds of sells already placed in that wallet, so no wallet balance is negative at any step; a sell SHALL always be eligible. When no remaining buy is eligible, it SHALL place the sell that most reduces the distance. Amounts SHALL NOT change with the order. Ties within a wallet SHALL go to the larger amount, then sells before buys, and SHALL NOT depend on ticker names or the order of the inputs. Each trade SHALL have a step number that restarts at 1 in each wallet, shown in the table and as the first column of the CSV, with rows in the same order.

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
- **THEN** its first column is `step`, its rows are grouped by wallet and follow the step order within each, and its currency column shows the grouping

### Requirement: Say when money limits the plan

The application SHALL show one short plain note when a currency's money cannot take its holdings to target, naming the currency and the amount in that currency, such as "USD buys are limited to the US$200.00 in your USD wallet." It SHALL show no such note when every target is reached.

#### Scenario: A wallet is short

- **WHEN** a USD wallet cannot fund the USD buys needed
- **THEN** the plan shows that note in US dollars

### Requirement: Amounts stay in their own currency

Every amount in the trade table, totals, notices, review, Help and CSV export SHALL be in the currency it is paid or received in: the holding's or the wallet's currency. The application SHALL NOT show a trade amount converted to the home currency. A home-currency figure MAY appear only as a share (weights and risk), or, when a single comparable total is unavoidable, labelled "in" and the home currency.

#### Scenario: A ZAR and a USD holding

- **WHEN** the plan trades a ZAR holding and a USD holding
- **THEN** the ZAR trade shows ZAR amounts and the USD trade shows US$ amounts

### Requirement: Readable trade table

The application SHALL present proposed trades as one section per wallet when the plan has several, each with a heading naming the wallet, that wallet's totals and limit note, and a table with action, ticker, amount, estimated fee and the weight before and after. Trades SHALL be listed in the order they should be placed, each with its step number, and one short line SHALL say to place each wallet's trades in this order and that the portfolio stays as balanced as it can be if the user stops part-way. Every amount SHALL carry its currency, be right-aligned and be grouped. Totals SHALL be shown per wallet: sales, purchases, estimated fees and residual cash. The table SHALL stay a table on small screens, with every required detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount in each currency and that sales may not settle first, and SHALL NOT repeat it on each row

#### Scenario: Read the totals per wallet

- **WHEN** the plan involves more than one wallet
- **THEN** the application SHALL show a totals group for each wallet in its own currency

### Requirement: Take the trades

The application SHALL let a user copy the trades as plain text and download them as CSV, and SHALL move focus to the trades after a successful analysis. The CSV SHALL start with each trade's step and carry its currency, with plain numbers. Rows and copied text SHALL be grouped by wallet and in step order within each.

#### Scenario: Copy trades

- **WHEN** a user chooses Copy trades
- **THEN** the application SHALL copy one line per trade with side, ticker, amount and currency, and confirm that it copied
