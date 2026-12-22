## ADDED Requirements

### Requirement: Target weights chart

The application SHALL show the target weights as a chart, not a table: for each holding a bar for its weight now and a bar for its target weight, sorted by target descending, each bar labelled with its percentage, with the signed point move beside the ticker. Without a trade plan it SHALL show the target bars alone. The chart SHALL have a group accessible name, one focusable row per holding with an arrow-key readout, and a visually hidden table with the same numbers plus after-trades weight, gap and cash. It SHALL fit 320 px without horizontal scrolling, and SHALL NOT rely on colour alone.

#### Scenario: See the move at 320 px

- **WHEN** a user opens Target weights at 320 px width
- **THEN** each holding SHALL show a now bar and a target bar with labelled percentages and the ticker readable, with no horizontal scrolling

#### Scenario: Read the numbers as text

- **WHEN** a screen reader user opens Target weights
- **THEN** each row SHALL announce ticker, weight now, target and the move in points, and a table SHALL give now, target, after trades, gap and cash
