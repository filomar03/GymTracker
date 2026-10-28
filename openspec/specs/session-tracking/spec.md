# session-tracking Specification

## Purpose

Defines the tracking screen as implemented: opening the in-progress session, reps and history-seeded weight input, ordered rest timers with a vibrating alarm, set saving, feedback, and completion. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Tracking screen opens the in-progress session
The tracking screen SHALL show the in-progress session of the plan identified by the route, presenting each exercise of the plan in order as a non-editable block with the exercise name and tips, one row per set, and a feedback field. When no in-progress session belongs to that plan, the screen SHALL show a message instead of the tracking content and SHALL NOT start a session.

#### Scenario: Resuming shows recorded values
- **WHEN** the user resumes an in-progress session in which set 1 of bench press was recorded at 8 reps and 60 kg
- **THEN** the tracking screen shows set 1 of bench press with 8 reps and 60 kg

#### Scenario: No session for the plan
- **WHEN** the tracking route is opened for a plan that has no in-progress session
- **THEN** a message says there is no session in progress for this plan and no session is created

### Requirement: Weight entry without history becomes the seed
When a set has no weight history, the screen SHALL show a numeric text field for its weight. Once the user enters a valid weight (zero or more), that value SHALL be recorded for the set. A weight greater than zero SHALL also act as the seed of every set of the exercise that has none: those sets SHALL then show a slider with a range of the entered value plus or minus 50 percent, and those with no weight SHALL take the value as their weight. A weight of zero SHALL be recorded but SHALL NOT act as a seed.

#### Scenario: Entered weight turns into a slider
- **WHEN** set 1 of a first-time exercise shows a text field and the user enters 40
- **THEN** set 1 records 40 and shows a slider at 40 with a range of 20 to 60

#### Scenario: Invalid entry is not recorded
- **WHEN** the user enters a value that is not a number greater than zero
- **THEN** nothing is recorded and the text field remains

### Requirement: Typed weight on a slider set
When a set shows a weight slider, its weight label SHALL be tappable and SHALL turn into a numeric text field holding the current weight. A valid weight greater than zero entered there SHALL be recorded immediately and the field SHALL return to the label. If the entered weight lies within the slider's current range, the range SHALL stay unchanged; otherwise the entered weight SHALL become the set's seed and the slider range SHALL become that value plus or minus 50 percent. An invalid entry SHALL record nothing and SHALL leave the weight unchanged.

#### Scenario: Typed weight inside the range
- **WHEN** set 1's slider ranges from 40 to 120 and the user taps the weight label and enters 82.5
- **THEN** set 1 records 82.5 and the slider shows 82.5 with its range still 40 to 120

#### Scenario: Typed weight outside the range re-centres the slider
- **WHEN** set 1's slider ranges from 40 to 120 and the user taps the weight label and enters 140
- **THEN** set 1 records 140 and the slider shows 140 with a range of 70 to 210

#### Scenario: Invalid typed weight is ignored
- **WHEN** the user taps the weight label and enters a value that is not a number greater than zero
- **THEN** nothing is recorded and the label shows the previous weight

### Requirement: Set completion follows its rest timer
Every set, including the last set of each exercise, SHALL have a rest timer, and a set SHALL count as completed when its rest timer reaches zero or is skipped. Completing a set SHALL record the reps and weight currently shown for it, including a seeded weight the user did not change. Every set SHALL remain editable while the session is in progress, before and after it is completed, and any change the user makes to reps or weight SHALL be recorded immediately.

#### Scenario: Untouched seeded weight is recorded when the timer reaches zero
- **WHEN** set 1's slider shows the seeded weight 80, the user does not move it, and set 1's rest timer reaches zero
- **THEN** set 1 is recorded with its displayed reps and a weight of 80

#### Scenario: Last set is completed by its own timer
- **WHEN** the user skips the timer of an exercise's last set, or lets it reach zero
- **THEN** that last set is recorded with its displayed reps and weight

#### Scenario: Completed sets stay editable
- **WHEN** set 1's timer has finished and the user then changes set 1's reps
- **THEN** the new reps value is recorded for set 1

### Requirement: Rest timer controls
Rest timers SHALL run strictly in screen order (exercises in plan order, sets in order within each exercise). Each timer SHALL be started by the user and SHALL offer a skip control. A timer SHALL be startable or skippable only when it has not been started or skipped, no timer of the session is running or ringing, and every timer above it on the screen, including those of earlier exercises, has finished or been skipped. A running timer SHALL show its remaining time and a bar that fills from left to right as the rest elapses (empty before the timer starts). Skipping a timer SHALL complete its set without running the timer.

On reaching zero a timer SHALL start ringing: its set is completed, the device SHALL vibrate in a repeating pattern (no sound), and the timer SHALL show a stop control in place of its start control. Ringing SHALL end when the user presses the stop control, when the user presses the volume-down button (on Android, without changing the volume), or when the app leaves the foreground (for example when the power button turns the screen off) or the tracking screen is left. A timer that reached zero while the app was away SHALL be finished without ringing. A finished or skipped timer SHALL show a full bar styled as exhausted and SHALL NOT be startable again.

#### Scenario: Later timer is locked until earlier ones are finished or skipped
- **WHEN** the timer of set 1 of the first exercise has neither finished nor been skipped
- **THEN** the start and skip controls of every timer below it, including those of later exercises, are disabled

#### Scenario: Only one timer at a time
- **WHEN** a timer is running or ringing
- **THEN** no other timer of the session can be started or skipped

#### Scenario: Skipping unlocks the next timer
- **WHEN** the user skips set 1's timer
- **THEN** set 1 is completed with its displayed reps and weight, its timer shows as exhausted, and set 2's timer becomes startable

#### Scenario: Timer end rings until stopped
- **WHEN** a running timer reaches zero
- **THEN** its bar is full, a stop control is shown, and the device vibrates repeatedly until the user presses stop, after which the timer shows as exhausted and cannot be started again

#### Scenario: Volume-down stops the alarm
- **WHEN** a timer is ringing on Android and the user presses the volume-down button
- **THEN** the ringing stops, the timer shows as exhausted, and the device volume is unchanged

#### Scenario: Screen off stops the alarm
- **WHEN** a timer is ringing and the user presses the power button
- **THEN** the ringing stops and, on return, the timer shows as exhausted

### Requirement: Feedback field behavior
Each exercise's feedback field SHALL show the session's feedback (prefilled from the chain's last session), SHALL record the user's edits, and SHALL offer a clear button that empties and records the field as empty. An untouched prefilled value SHALL remain recorded as-is.

#### Scenario: Clearing feedback
- **WHEN** the user taps the clear button of a prefilled feedback field
- **THEN** the field is empty and the exercise's feedback is recorded as empty

### Requirement: Completing from the tracking screen
The tracking screen's complete action SHALL ask for confirmation when any rest timer has neither finished nor been skipped or any set lacks a valid weight (zero or more, entered or seeded; none is not valid) or valid reps (a whole number, zero or more); without confirmation nothing SHALL change. On completion (directly, or after confirmation) the screen SHALL end the session and return the user to the home screen; it SHALL NOT record any further set values, so a set whose timer neither finished nor was skipped keeps only the values the user changed.

#### Scenario: Clean completion returns home
- **WHEN** every timer has finished or been skipped, every set has a weight, and the user taps complete
- **THEN** the session ends without a prompt and the home screen is shown with no session in progress

#### Scenario: Cancelled confirmation keeps the session
- **WHEN** a timer has neither finished nor been skipped, the user taps complete, and cancels the confirmation
- **THEN** the session stays in progress and the tracking screen remains open
