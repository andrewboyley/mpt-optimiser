## ADDED Requirements

### Requirement: Help page

The application SHALL provide a Help page at `#/help`, linked from the header, that explains diversification, correlation grouping, the cluster tree, the weight split and the weights-to-trades flow using graphics built from an example portfolio labelled as not the user's. The page SHALL state that it is an estimate and that the application places no orders.

#### Scenario: Open Help from the header

- **WHEN** a user selects the Help link
- **THEN** the page SHALL show one level-one heading with focus, set the document title to "Help - MPT Optimiser", and offer a "Back to portfolio" link

#### Scenario: Workspace state survives

- **WHEN** a user visits Help and returns, or uses the browser back button
- **THEN** typed and saved holdings and any running analysis SHALL be unchanged

### Requirement: Accessible Help graphics

Every graphic on the Help page SHALL have an accessible name and description, SHALL convey values in text as well as colour, and SHALL fit from 320 to 1440 pixels without horizontal scrolling. The page SHALL load no remote assets.

#### Scenario: Screen reader reaches a graphic

- **WHEN** a screen reader user reaches a graphic
- **THEN** it SHALL be announced as an image with a name and a description of its values

### Requirement: Honest example on the Help page

The Help page SHALL describe the application's method as it is implemented: the cluster tree orders the tickers and the ordered list is cut in half repeatedly, with the lower-variance half receiving the larger share. It SHALL state that returns are not forecast, label its example as not a recommendation, and show the four steps from entering holdings to placing orders at the user's own broker.

#### Scenario: Halving differs from the tree

- **WHEN** the ordered list is cut in half at a point that is not a join of the cluster tree
- **THEN** the page SHALL still describe the cuts as halving an ordered list and SHALL NOT present them as tree joins

#### Scenario: Mixing does not help

- **WHEN** the example correlation is high enough that the lowest-risk mix is all of the calmer asset
- **THEN** the page SHALL say mixing does not help instead of showing a bare zero
