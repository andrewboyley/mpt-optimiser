## ADDED Requirements

### Requirement: Risk review

The application SHALL show a collapsed "Risk" item after the target weights, computed from the same daily returns as the analysis. It SHALL list each ticker's target weight and share of portfolio variance as paired bars in a table sorted by risk share, with the numbers in text and the bars hidden from assistive technology. It SHALL state that HRP balances risk between groups, not equally per ticker. It SHALL NOT use gauges, return figures or forecast wording.

#### Scenario: Compare risk share with weight

- **WHEN** a user opens the Risk item after an analysis
- **THEN** the application SHALL show one row per ticker with target weight and risk share, largest risk share first, and the shares SHALL sum to 100%

#### Scenario: Risk shown without trades

- **WHEN** the analysis has no trades to show or trades could not be planned
- **THEN** the Risk item SHALL still be shown

### Requirement: Historical volatility before and after

The Risk item SHALL state annualised volatility for the current holdings and for the target weights, from the same daily returns, in words saying it would have been so in the window, and SHALL name the window dates. Annualisation SHALL use 252 sessions per year.

#### Scenario: Read the two figures

- **WHEN** the Risk item is open
- **THEN** it SHALL read "would have been" with both percentages and the window start and end dates, and SHALL NOT present them as a forecast

### Requirement: Near-duplicate pairs

The Risk item SHALL list ticker pairs whose correlation is at or above 0.80, highest first, each with its value, and SHALL say "No pairs at or above 0.80." when there are none. It SHALL NOT advise buying or selling.

#### Scenario: Two holdings move together

- **WHEN** two holdings have a correlation of 0.80 or more in the window
- **THEN** the pair and its correlation SHALL be listed

#### Scenario: No pair qualifies

- **WHEN** no pair reaches 0.80
- **THEN** the application SHALL show "No pairs at or above 0.80."

### Requirement: Risk review fits small screens

The Risk item SHALL fit from 320 to 1440 pixels without horizontal scrolling.

#### Scenario: Phone width

- **WHEN** a user opens the Risk item at 320 px width
- **THEN** the page SHALL NOT scroll horizontally
