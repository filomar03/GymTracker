## MODIFIED Requirements

### Requirement: Tracking screen opens the in-progress session
The tracking screen SHALL show the in-progress session of the plan identified by the route, presenting each exercise of the plan in order as a block with the exercise name and tips, the controls of one set at a time (see "Exercise block tracks one set at a time"), and a feedback field. When no in-progress session belongs to that plan, the screen SHALL show a message instead of the tracking content and SHALL NOT start a session.

#### Scenario: Resuming shows recorded values
- **WHEN** the user resumes an in-progress session in which set 1 of bench press was recorded at 8 reps and 60 kg and its timer was skipped
- **THEN** the tracking screen shows bench press on a set that is still open, and set 1 with 8 reps and 60 kg when the user steps back to it

#### Scenario: No session for the plan
- **WHEN** the tracking route is opened for a plan that has no in-progress session
- **THEN** a message says there is no session in progress for this plan and no session is created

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

## ADDED Requirements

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
