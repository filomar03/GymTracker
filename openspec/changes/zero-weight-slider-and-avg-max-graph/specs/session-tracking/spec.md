# Spec Delta

## ADDED Requirements

### Requirement: Weight slider for sets without history
A set without weight history SHALL show a weight slider with a range of 0 to 100 starting at 0, and its weight SHALL be 0 from the start of the session. Its weight label SHALL be tappable as on any slider set. Moving the slider SHALL record the weight when the user releases it.

#### Scenario: First-time exercise starts at zero
- **WHEN** a session starts for a plan whose exercise has never been tracked
- **THEN** each of its sets shows a slider from 0 to 100 at 0, and reopening the session shows 0 for those sets

#### Scenario: Slider writes on release
- **WHEN** the user drags the slider of a set and releases it at 40
- **THEN** 40 is recorded for that set

### Requirement: Weight cascade for sets without history
When the weight of a set without history is set, by releasing its slider or by typing a valid weight on its label, the value SHALL be recorded for that set and for every set without history below it in the same exercise, and those sets SHALL take the slider range of the set that was changed. Sets with history SHALL NOT start a cascade and SHALL NOT receive one. Sets above the changed set SHALL be unchanged.

#### Scenario: Slider value ripples down
- **WHEN** an exercise without history has sets 1 to 4 and the user releases set 2's slider at 30
- **THEN** sets 2, 3 and 4 record 30 and show sliders from 0 to 100 at 30, and set 1 is unchanged

#### Scenario: Typed weight outside the range ripples with its range
- **WHEN** an exercise without history has three sets at 0 and the user types 140 on set 1's weight label
- **THEN** sets 1, 2 and 3 record 140 and show sliders from 70 to 210

#### Scenario: Sets with history are left alone
- **WHEN** set 3 of an exercise has history, sets 1 and 2 do not, and the user releases set 1's slider at 20
- **THEN** sets 1 and 2 record 20 and set 3 keeps its weight and range

#### Scenario: A set with history does not cascade
- **WHEN** the user changes the weight of a set that has history
- **THEN** only that set's weight changes

## MODIFIED Requirements

### Requirement: Typed weight on a slider set
When a set shows a weight slider, its weight label SHALL be tappable and SHALL turn into a numeric text field holding the current weight. A valid weight (a number of zero or more) entered there SHALL be recorded immediately and the field SHALL return to the label. If the entered weight lies within the slider's current range, the range SHALL stay unchanged; otherwise the entered weight SHALL become the set's seed and the slider range SHALL become that value plus or minus 50 percent (0 to 100 for 0). On a set without history the value and range then cascade to the sets below it. An invalid entry SHALL record nothing and SHALL leave the weight unchanged.

#### Scenario: Typed weight inside the range
- **WHEN** set 1's slider ranges from 40 to 120 and the user taps the weight label and enters 82.5
- **THEN** set 1 records 82.5 and the slider shows 82.5 with its range still 40 to 120

#### Scenario: Typed weight outside the range re-centres the slider
- **WHEN** set 1's slider ranges from 40 to 120 and the user taps the weight label and enters 140
- **THEN** set 1 records 140 and the slider shows 140 with a range of 70 to 210

#### Scenario: Zero is a valid typed weight
- **WHEN** set 1's slider ranges from 40 to 120 and the user taps the weight label and enters 0
- **THEN** set 1 records 0 and the slider shows 0 with a range of 0 to 100

#### Scenario: Invalid typed weight is ignored
- **WHEN** the user taps the weight label and enters a value that is not a number of zero or more
- **THEN** nothing is recorded and the label shows the previous weight

### Requirement: Completing from the tracking screen
The tracking screen's complete action SHALL ask for confirmation when any rest timer has neither finished nor been skipped, stating how many; without confirmation nothing SHALL change. On completion (directly, or after confirmation) the screen SHALL end the session and return the user to the home screen; it SHALL NOT record any further set values, so a set whose timer neither finished nor was skipped keeps the values it already has.

#### Scenario: Clean completion returns home
- **WHEN** every timer has finished or been skipped and the user taps complete
- **THEN** the session ends without a prompt and the home screen is shown with no session in progress

#### Scenario: Cancelled confirmation keeps the session
- **WHEN** a timer has neither finished nor been skipped, the user taps complete, and cancels the confirmation
- **THEN** the session stays in progress and the tracking screen remains open

#### Scenario: Untouched zero weights do not prompt
- **WHEN** every timer has finished or been skipped and some sets still show the starting weight of 0
- **THEN** the session ends without a prompt and those sets are recorded as 0

## REMOVED Requirements

### Requirement: Weight entry without history becomes the seed
**Reason**: Sets without history now start on a 0 to 100 slider at 0 instead of a text field, and the cascade to lower sets replaces the seeding of the exercise's other sets.
**Migration**: See "Weight slider for sets without history" and "Weight cascade for sets without history".
