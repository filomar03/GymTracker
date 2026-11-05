## MODIFIED Requirements

### Requirement: Typed weight on a slider set
When a set shows a weight slider, its weight label SHALL be tappable and SHALL turn into a numeric text field holding the current weight. A valid weight (a number of zero or more) entered there SHALL be recorded immediately and the field SHALL return to the label. If the entered weight lies within the slider's current range, the range SHALL stay unchanged; otherwise the entered weight SHALL become the set's seed and the slider range SHALL be recomputed from it by the seeded-range rule (0 to 100 with a step of 1 for 0). When the entry is the first weight change of set 1 without history since the screen was opened, the value and range then cascade to the sets below it. An invalid entry SHALL record nothing and SHALL leave the weight unchanged.

#### Scenario: Typed weight inside the range
- **WHEN** set 1's slider ranges from 75 to 85 in steps of 0.5 and the user taps the weight label and enters 82.5
- **THEN** set 1 records 82.5 and the slider shows 82.5 with its range still 75 to 85

#### Scenario: Typed weight outside the range re-centres the slider
- **WHEN** set 1's slider ranges from 75 to 85 in steps of 0.5 and the user taps the weight label and enters 140
- **THEN** set 1 records 140 and the slider shows 140 with a range of 135 to 145

#### Scenario: Zero is a valid typed weight
- **WHEN** set 1's slider ranges from 75 to 85 and the user taps the weight label and enters 0
- **THEN** set 1 records 0 and the slider shows 0 with a range of 0 to 100 in steps of 1

#### Scenario: Invalid typed weight is ignored
- **WHEN** the user taps the weight label and enters a value that is not a number of zero or more
- **THEN** nothing is recorded and the weight is unchanged

### Requirement: Weight slider for sets without history
A set without weight history SHALL show a weight slider with a range of 0 to 100 and a step of 1, whatever its exercise's slider step, starting at 0, and its weight SHALL be 0 from the start of the session. The same range and step SHALL apply to a set whose seed is 0. Its weight label SHALL be tappable as on any slider set. Moving the slider SHALL record the weight when the user releases it.

#### Scenario: First-time exercise starts at zero
- **WHEN** a session starts for a plan whose exercise has never been tracked
- **THEN** each of its sets shows a slider from 0 to 100 in steps of 1 at 0, and reopening the session shows 0 for those sets

#### Scenario: Custom step is ignored without a seed
- **WHEN** a set has no history and its exercise's slider step is 2.5
- **THEN** its slider ranges from 0 to 100 in steps of 1

#### Scenario: Slider writes on release
- **WHEN** the user drags the slider of a set and releases it at 40
- **THEN** 40 is recorded for that set

### Requirement: Weight cascade for sets without history
When set 1 of an exercise has no history and its weight is set for the first time since the tracking screen was opened, by releasing its slider or by typing a valid weight on its label, the value SHALL be recorded for set 1 and for every set without history below it, and those sets SHALL take set 1's slider range and step. Any other weight change, of set 1 or of another set, SHALL change only that set. Sets with history SHALL NOT receive a cascade. Leaving the screen and returning SHALL let the next weight change of set 1 cascade again.

#### Scenario: Slider value ripples down
- **WHEN** an exercise without history has sets 1 to 4 and the user releases set 1's slider at 30
- **THEN** sets 1 to 4 record 30 and show sliders from 0 to 100 at 30

#### Scenario: Typed weight outside the range ripples with its range
- **WHEN** an exercise without history has three sets at 0, its slider step is 0.5, and the user types 140 on set 1's weight label
- **THEN** sets 1, 2 and 3 record 140 and show sliders from 135 to 145 in steps of 0.5

#### Scenario: A second change of set 1 does not cascade
- **WHEN** an exercise without history had set 1 cascade 30 to sets 2 and 3, and the user then releases set 1's slider at 40 without leaving the screen
- **THEN** set 1 records 40 and sets 2 and 3 keep 30

#### Scenario: A set other than set 1 does not cascade
- **WHEN** an exercise without history has sets 1 to 4 and the user releases set 2's slider at 30
- **THEN** only set 2 records 30, and sets 1, 3 and 4 are unchanged

#### Scenario: Returning to the screen allows a new cascade
- **WHEN** set 1 of an exercise without history already cascaded, the user leaves the tracking screen, returns, and releases set 1's slider at 50
- **THEN** set 1 and every set without history below it record 50 and take set 1's range and step

#### Scenario: Sets with history are left alone
- **WHEN** set 3 of an exercise has history, sets 1 and 2 do not, and the user releases set 1's slider at 20 for the first time
- **THEN** sets 1 and 2 record 20 and set 3 keeps its weight and range

#### Scenario: A set with history does not cascade
- **WHEN** the user changes the weight of a set that has history
- **THEN** only that set's weight changes

## ADDED Requirements

### Requirement: Seeded slider range is a fixed number of steps
A set with a weight seed greater than 0 SHALL show a slider whose step is its exercise's slider step (0.5 unless set otherwise) and whose range is the seed minus 10 steps to the seed plus 10 steps, the lower bound never below 0. The range SHALL NOT depend on the seed's magnitude beyond that.

#### Scenario: Heavy seed
- **WHEN** a set's seed is 100 and its exercise's slider step is 0.5
- **THEN** its slider ranges from 95 to 105 in steps of 0.5

#### Scenario: Custom step
- **WHEN** a set's seed is 60 and its exercise's slider step is 2.5
- **THEN** its slider ranges from 35 to 85 in steps of 2.5

#### Scenario: Seed near zero clamps the lower bound
- **WHEN** a set's seed is 3 and its exercise's slider step is 0.5
- **THEN** its slider ranges from 0 to 8 in steps of 0.5

### Requirement: Slider thumb is easy to grab
The weight slider's thumb SHALL have a touch target larger than the platform default so that a drag gesture starts reliably when the thumb is pressed near it.

#### Scenario: Drag starts near the thumb
- **WHEN** the user presses slightly off the visible thumb and drags
- **THEN** the thumb follows the drag and the weight is recorded on release
