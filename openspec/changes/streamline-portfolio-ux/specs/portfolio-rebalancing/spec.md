## ADDED Requirements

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
