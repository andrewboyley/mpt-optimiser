## MODIFIED Requirements

### Requirement: Readable trade table

The application SHALL present proposed trades as one table with action, ticker, signed amount and estimated fee. Sells SHALL come first. Each ticker SHALL show a weight bar from current to target weight with the target and a signed point change. A summary above the table SHALL show total sales, total purchases, estimated fees and residual cash as text, and MAY show how purchases are funded. Buy and sell SHALL be named in text, never by colour alone, and each visual SHALL have an accessible name giving its values. Amounts SHALL be right-aligned and grouped. The table SHALL stay a table on small screens, with every detail reachable without horizontal scrolling.

#### Scenario: Read the trades on a phone

- **WHEN** a user views the trades at 320 px width
- **THEN** each row SHALL show action, ticker, weight bar, amount and fee, and the table SHALL NOT require horizontal scrolling

#### Scenario: Buys rely on sale proceeds

- **WHEN** any buy relies on proceeds from planned sales
- **THEN** the application SHALL show one notice for the whole table stating the amount and that sales may not settle first, and SHALL NOT repeat it on each row
