## MODIFIED Requirements

### Requirement: Fee-aware cash recommendations

The application SHALL convert targets into buy and sell recommendations for the single portfolio using its recorded position values (each in its own currency), its wallets (one amount per currency, the value the user plans to invest before planned sale proceeds) and editable trade fee assumptions per currency. Each wallet SHALL fund only buys in its own currency, and sale proceeds SHALL return to the wallet of the same currency. It SHALL show estimated fees, trade amounts, cash impact and residual cash in each currency, with fee-inclusive and fee-exclusive amounts distinguished. Recommendations SHALL ensure purchases and fees are covered by the wallet plus net planned sale proceeds (plus converted money when conversion is allowed), apply each currency's fee minimums, work in each currency's minor units, and keep sales within long-only holdings.

#### Scenario: Fund buys with planned investment and net sales

- **WHEN** optimisation recommends sales and purchases and a wallet holds an amount
- **THEN** recommended purchases including fees do not exceed that wallet plus its net sale proceeds, and recommended sales do not exceed holdings

#### Scenario: Change fee assumptions

- **WHEN** the user changes an applicable buy or sell fee
- **THEN** affected cash recommendations and fee estimates update without changing the HRP weights solely because of the fee edit

#### Scenario: Conversion is off

- **WHEN** holdings and wallets span several currencies and conversion is not allowed
- **THEN** each currency's buys are funded only from that currency's wallet and sales, the plan gets as close to the targets as that money allows, and the application does not claim that funds can be transferred between broker accounts

#### Scenario: Whole-unit currency

- **WHEN** a wallet is in a currency without decimals, such as JPY
- **THEN** every amount, fee and residual for it is a whole number of units

#### Scenario: Review a rebalance recommendation

- **WHEN** a rebalance result is shown
- **THEN** the application presents it for manual review and does not connect to a broker or place an order

### Requirement: Optional currency conversion

The application SHALL offer an "Allow currency conversion" setting, off by default, with one conversion fee percentage (default 0). When it is on, the planner SHALL convert spare money from one wallet into a currency whose buys exceed its wallet, at the latest FX rate, and SHALL list each conversion before the buys with the amount paid, the amount received, the rate and the fee.

#### Scenario: Convert to fund a buy

- **WHEN** conversion is allowed and a currency needs more money than its wallet and sales hold while another wallet has spare money
- **THEN** the plan shows a conversion row such as "Convert R1,000.00 → $54.11 at 18.48, fee R5.00" before the buys, and the buys are funded from the converted money

#### Scenario: Not enough spare money

- **WHEN** all spare money cannot cover the shortfall
- **THEN** the plan converts what is available and sizes the buys to what that covers

### Requirement: Readable trade table

The application SHALL present proposed trades as one table with action, ticker, amount, estimated fee and the weight before and after. Sells SHALL come first, then conversions, then buys. Every amount SHALL carry its currency, be right-aligned and be grouped. Totals SHALL be shown per wallet: sales, purchases, estimated fees and residual cash. The table SHALL stay a table on small screens, with every required detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount and that sales may not settle first, and SHALL NOT repeat it on each row

#### Scenario: Read the totals per wallet

- **WHEN** the plan involves more than one wallet
- **THEN** the application SHALL show a totals group for each wallet in its own currency

### Requirement: Take the trades

The application SHALL let a user copy the trades as plain text and download them as CSV, and SHALL move focus to the trades after a successful analysis. The CSV SHALL carry each trade's currency and each conversion as its own row, with plain numbers.

#### Scenario: Copy trades

- **WHEN** a user chooses Copy trades
- **THEN** the application SHALL copy one line per trade or conversion with side, ticker, amount and currency, and confirm that it copied
