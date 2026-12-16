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
