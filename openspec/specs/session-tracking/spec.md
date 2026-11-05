# session-tracking Specification

## Purpose

Defines the tracking screen as implemented: opening the in-progress session, reps and history-seeded weight input, ordered rest timers with a vibrating alarm, set saving, feedback, and completion. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Tracking screen opens the in-progress session
The tracking screen SHALL show the in-progress session of the plan identified by the route, presenting each exercise of the plan in order as a block with the exercise name and tips, the controls of one set at a time (see "Exercise block tracks one set at a time"), and a feedback field. When no in-progress session belongs to that plan, the screen SHALL show a message instead of the tracking content and SHALL NOT start a session.

#### Scenario: Resuming shows recorded values
- **WHEN** the user resumes an in-progress session in which set 1 of bench press was recorded at 8 reps and 60 kg and its timer was skipped
- **THEN** the tracking screen shows bench press on a set that is still open, and set 1 with 8 reps and 60 kg when the user steps back to it

#### Scenario: No session for the plan
- **WHEN** the tracking route is opened for a plan that has no in-progress session
- **THEN** a message says there is no session in progress for this plan and no session is created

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

### Requirement: Set completion follows its rest timer
Every set, including the last set of each exercise, SHALL have a rest timer, and a set SHALL count as completed when its rest timer reaches zero or is skipped. Completing a set SHALL record the reps and weight currently shown for it, including a seeded weight the user did not change. A set that is not completed SHALL be editable, and any change the user makes to its reps or weight SHALL be recorded immediately. A completed set SHALL NOT be editable on the tracking screen: its reps controls, weight slider and weight label ignore input.

#### Scenario: Untouched seeded weight is recorded when the timer reaches zero
- **WHEN** set 1's slider shows the seeded weight 80, the user does not move it, and set 1's rest timer reaches zero
- **THEN** set 1 is recorded with its displayed reps and a weight of 80

#### Scenario: Last set is completed by its own timer
- **WHEN** the user skips the timer of an exercise's last set, or lets it reach zero
- **THEN** that last set is recorded with its displayed reps and weight

#### Scenario: Set is editable until it is completed
- **WHEN** set 1's timer is idle or running and the user changes set 1's reps
- **THEN** the new reps value is recorded for set 1

#### Scenario: Completed sets stay editable
- **WHEN** set 1's timer has finished, ringing included, or was skipped, and the user tries to change set 1's reps, slider or weight label (this scenario's old outcome is reversed: completed sets are now read-only)
- **THEN** nothing changes: set 1 keeps its recorded reps and weight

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
The tracking screen's complete action SHALL ask for confirmation when any set has no recorded row, stating how many; without confirmation nothing SHALL change. On completion (directly, or after confirmation) the screen SHALL end the session and return the user to the home screen. Completing SHALL record every set that has no row, in order, with 0 reps and the weight currently shown for it (its seed when untouched, else 0), so unrecorded sets are never left in the middle of recorded ones.

#### Scenario: Clean completion returns home
- **WHEN** every timer has finished or been skipped and the user taps complete
- **THEN** the session ends without a prompt and the home screen is shown with no session in progress

#### Scenario: Cancelled confirmation keeps the session
- **WHEN** a set has no recorded row, the user taps complete, and cancels the confirmation
- **THEN** the session stays in progress, nothing is recorded and the tracking screen remains open

#### Scenario: Untouched zero weights do not prompt
- **WHEN** every timer has finished or been skipped and some sets still show the starting weight of 0
- **THEN** the session ends without a prompt and those sets are recorded as 0

#### Scenario: Early completion records the rest with 0 reps
- **WHEN** an exercise of 4 sets has sets 1 and 2 recorded, set 3 is shown at 62.5, and the user confirms Complete workout
- **THEN** sets 3 and 4 are recorded with 0 reps, set 3 at 62.5 and set 4 at its seed, and the session ends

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

### Requirement: A set is written when its timer is consumed
A set SHALL be written to the session only when its rest timer reaches zero or is skipped, with the reps and weight shown at that moment (the seed when untouched). Until then, changes to its reps and weight SHALL be kept on screen only, and they SHALL replace the wording "recorded immediately" elsewhere in this spec for sets not yet completed. Sets SHALL be written strictly in order (exercises in plan order, sets in order within each exercise), as the timer rules already guarantee. Starting a session SHALL write no sets.

#### Scenario: Edits before the timer are not stored
- **WHEN** the user changes set 1's reps and weight and has not started or skipped its timer, then leaves the tracking screen
- **THEN** no set is stored for set 1 and returning shows set 1 with its seed

#### Scenario: Skipping stores the set
- **WHEN** the user changes set 1's weight to 62.5 and skips its timer
- **THEN** set 1 is stored with the shown reps and 62.5

### Requirement: Resume derives progress from stored sets
When the tracking screen opens a session, each exercise's block SHALL treat its stored sets as completed (read-only, timer finished) and SHALL open on its first set with no stored row. Rest timer ordering SHALL treat stored sets as finished, so the next timer is startable immediately. This SHALL hold after the app was restarted or when timers were never used.

#### Scenario: Resume after restart
- **WHEN** sets 1 and 2 of the first exercise are stored, the app was restarted and the session is resumed
- **THEN** the block shows "Set 3 / n", sets 1 and 2 are read-only, and set 3's timer is startable

#### Scenario: Resume at a later exercise
- **WHEN** every set of the first exercise is stored and the second has none
- **THEN** the first block shows its last set, read-only, the second block shows "Set 1 / n", and the second block's first timer is startable

### Requirement: Exercise block tracks one set at a time
Each exercise block SHALL show only one of its sets at a time: a header reading the shown set's number and the exercise's set count (for example "Set 2 / 4") at the top of the block with a previous and a next arrow, then that set's reps, weight slider and rest timer. The block SHALL open on the first set that is not completed, or on the last set when every set is completed. The previous arrow SHALL be disabled on the first set and the next arrow on the last set. Pressing an arrow SHALL show the neighbouring set with a horizontal slide inside the block. Changing the shown set SHALL NOT change any timer, recorded value or other exercise's block, and the feedback field SHALL stay in place below the set.

#### Scenario: Block starts on set 1
- **WHEN** a session starts for an exercise with 4 sets
- **THEN** its block shows "Set 1 / 4" with the previous arrow disabled and the next arrow enabled, and no other set's controls

#### Scenario: Arrows move between sets
- **WHEN** the user presses the next arrow on set 1 of 4
- **THEN** the block slides to "Set 2 / 4" with both arrows enabled

#### Scenario: Arrows disabled at the ends
- **WHEN** the block shows the last set
- **THEN** the next arrow is disabled

#### Scenario: Stepping ahead does not unlock the timer
- **WHEN** set 1's timer has not finished and the user steps to set 2
- **THEN** set 2's start and skip controls are disabled and set 2's reps and weight can be edited

### Requirement: Block advances when a set's timer is over
When the rest timer of the set a block is showing finishes (the alarm stopped, or ended while the app was away) or is skipped, the block SHALL slide to the next set. It SHALL NOT slide while the timer is running or ringing, SHALL NOT slide on the last set, and SHALL NOT slide when the user was viewing a different set than the one whose timer ended.

#### Scenario: Skip moves to the next set
- **WHEN** the block shows "Set 1 / 3" and the user skips its timer
- **THEN** set 1 is recorded and read-only and the block slides to "Set 2 / 3"

#### Scenario: Ringing waits for stop
- **WHEN** the timer of the shown set reaches zero and rings
- **THEN** the block stays on that set, read-only, until the user presses stop, then slides to the next set

#### Scenario: Last set stays
- **WHEN** the block shows the last set and its timer finishes
- **THEN** the block stays on the last set

#### Scenario: Viewing another set
- **WHEN** set 1's timer is running and the user steps to set 2, then set 1's timer finishes
- **THEN** the block keeps showing set 2
