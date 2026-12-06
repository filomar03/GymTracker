## ADDED Requirements

### Requirement: A read-only weight slider looks inactive
While a set is read-only (its timer consumed), its weight slider's thumb and the filled part of its track SHALL be drawn in the theme's secondary text colour, not the accent colour; the thumb SHALL keep its enlarged size and its position at the shown weight. While the set is editable, the thumb and filled track SHALL be drawn in the accent colour. The colours SHALL follow the set's state as it changes, without leaving the screen.

#### Scenario: Completed set's slider greys out
- **WHEN** set 1's timer is skipped while set 1 is shown
- **THEN** set 1's slider thumb and filled track turn the secondary text colour, and the thumb stays at set 1's weight with the same size

#### Scenario: Open set's slider is accented
- **WHEN** a set that is not completed is shown
- **THEN** its slider thumb and filled track are in the accent colour

#### Scenario: Resumed completed set
- **WHEN** the user resumes a session and steps to a set that was already recorded
- **THEN** that set's slider thumb and filled track are in the secondary text colour
