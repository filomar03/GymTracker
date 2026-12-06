## ADDED Requirements

### Requirement: Calendar days take their workout's colour
On the Progress calendar, a highlighted day with exactly one completed session SHALL be filled with the colour of that session's plan chain: the palette colour at its colour slot modulo the palette size. A day with two or more completed sessions SHALL keep the app's accent fill, whichever chains they belong to. The palette SHALL hold 7 colours, distinct from one another and from the accent, each keeping the white day number readable in light and dark themes. Nothing else SHALL change: today's mark, tapping, and the date-picker calendar stay as they are.

#### Scenario: Single-session day in its chain colour
- **WHEN** the only session of 3 March belongs to a chain with slot 2
- **THEN** 3 March is filled with the palette's third colour, with a white day number

#### Scenario: Multi-session day keeps the accent
- **WHEN** two sessions started on 4 March, both of the same chain
- **THEN** 4 March is filled with the accent colour

#### Scenario: Palette cycles
- **WHEN** the only session of a day belongs to a chain with slot 8
- **THEN** that day is filled with the palette's second colour, like a chain with slot 1

#### Scenario: Archived chains keep their colour
- **WHEN** the only session of a day belongs to a deleted (hidden) plan's chain
- **THEN** the day is filled with that chain's colour, not the accent

#### Scenario: Colour follows edits
- **WHEN** a plan is modified as a clone after sessions were recorded on its earlier version
- **THEN** single-session days of both versions show the same colour, which matches the plan's home card
