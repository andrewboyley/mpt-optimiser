## MODIFIED Requirements

### Requirement: Readable trade table

The application SHALL present proposed trades as one table with action, ticker, signed amount and estimated fee. Sells SHALL come first. Each ticker SHALL show a weight bar from current to target weight from its weight now to its weight after trades, measured on one base (holdings plus cash to invest), with the target marked and a signed point change whose sign matches the trade. A summary above the table SHALL show sales, sell fees, purchases, buy fees and residual cash as text and MAY show how purchases plus buy fees are funded, with every funding figure reconcilable to a labelled figure. A trade whose fee is larger than its value SHALL be flagged in text; a fee over 1% of the value is never planned. Weights SHALL be shown with two decimals everywhere. Buy and sell SHALL be named in text, never by colour alone, and each visual SHALL have an accessible name giving its values. Amounts SHALL be right-aligned and grouped. The table SHALL stay a table on small screens, with every detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, weight bar, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount and that sales may not settle first, and SHALL NOT repeat it on each row
