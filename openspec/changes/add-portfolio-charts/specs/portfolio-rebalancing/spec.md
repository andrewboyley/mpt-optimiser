## ADDED Requirements

### Requirement: Portfolio charts

The application SHALL show a collapsed "Charts" item after the target weights, with a chart chosen from a list: price history of every holding rebased to 100 at the analysis window start; rolling 60-session annualised volatility for current and target weights; weight now, target and after trades per ticker; a correlation heatmap in HRP order with the dendrogram; and risk share against target weight. Every chart SHALL be computed from the same aligned daily history as the analysis, SHALL say it covers the analysis window and past data only, SHALL NOT show forecasts or return figures, and SHALL use at most five hues each paired with a dash pattern or marker.

#### Scenario: Read prices from the window start

- **WHEN** a user opens the Charts item after an analysis
- **THEN** the price chart SHALL show one line per holding starting at 100 on the window start date, with the window dates on the axis

#### Scenario: Compare volatility before and after

- **WHEN** the user chooses the volatility chart
- **THEN** it SHALL show a current-weights line and a target-weights line, worded as what volatility would have been in this window

#### Scenario: Charts without trades

- **WHEN** trades could not be planned or none are needed
- **THEN** the Charts item SHALL still be shown, and the weights chart SHALL say no after-trades weight exists

### Requirement: Correlation heatmap size limit

The correlation chart SHALL print each value in its cell and outline pairs at or above 0.80 for up to 12 holdings, and SHALL otherwise list the highest pairs and say why.

#### Scenario: Negative correlations

- **WHEN** two holdings have a negative correlation
- **THEN** its cell SHALL be tinted and hatched differently from a zero cell, the value SHALL be printed with at least 4.5:1 contrast, and a legend SHALL label -1, 0 and +1

#### Scenario: Many holdings

- **WHEN** an analysis has more than 12 holdings
- **THEN** the correlation view SHALL show a ranked pairs list instead of the heatmap

### Requirement: Accessible charts

Each chart SHALL have an accessible name, a text alternative table, a keyboard-operable readout, and SHALL fit from 320 to 1440 pixels without horizontal scrolling, with axis text of at least 12 pixels.

#### Scenario: Keyboard readout

- **WHEN** a user focuses the price chart and presses the arrow keys
- **THEN** the values for the chosen date SHALL be shown as text

#### Scenario: Phone width

- **WHEN** a user opens any chart at 320 px width
- **THEN** the page SHALL NOT scroll horizontally
