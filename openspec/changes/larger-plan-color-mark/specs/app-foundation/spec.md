## MODIFIED Requirements

### Requirement: Plan cards show their colour mark
Each plan card on the home screen SHALL show a filled circle 16 dp across in its plan chain's colour (the same colour its single-session days have on the Progress calendar) near the card's top-right corner: 24 dp in from the card's right edge, centred on the title's first line, without moving or covering the card's title and details. The circle SHALL be decorative: screen readers SHALL NOT announce it, and the card's tap and hold SHALL be unchanged.

#### Scenario: Card matches the calendar
- **WHEN** the home screen lists a plan whose chain has slot 2, and a day's only session belongs to that chain
- **THEN** the card's top-right circle and that calendar day have the same colour

#### Scenario: Different plans, different colours
- **WHEN** the home screen lists plans whose chains' slots differ modulo 7 (for example slots 0, 1 and 2)
- **THEN** each card's circle has a different colour; plans whose slots are equal modulo 7 (for example 0 and 7, hidden chains taking slots too) share a colour

#### Scenario: Not announced
- **WHEN** a screen reader focuses a plan card
- **THEN** it reads the title and details only, with no mention of the circle

#### Scenario: Circle size and place
- **WHEN** the home screen lists a plan card
- **THEN** its circle is 16 dp across, 24 dp from the card's right edge and centred on the title's first line

#### Scenario: Long title stays clear
- **WHEN** a plan's title is long enough to reach the right side of its card
- **THEN** the title wraps before the circle and never runs under it
