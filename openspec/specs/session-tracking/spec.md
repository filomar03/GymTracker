# session-tracking Specification

## Purpose

Defines the tracking screen as implemented: opening the in-progress session, reps and history-seeded weight input, ordered rest timers with a vibrating alarm, set saving, feedback, and completion. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Tracking screen opens the in-progress session
The tracking screen SHALL show the in-progress session of the plan identified by the route, presenting each exercise of the plan in order as a block with the exercise name and tips, the controls of one set at a time (see "Exercise block tracks one set at a time"), and a feedback field. Next to the plan title it SHALL show the time elapsed since the session started, in whole minutes (for example "12 min", at least 1), and SHALL keep it current while the screen is open. When no in-progress session belongs to that plan, the screen SHALL show a message instead of the tracking content and SHALL NOT start a session.

#### Scenario: Resuming shows recorded values
- **WHEN** the user resumes an in-progress session in which set 1 of bench press was recorded at 8 reps and 60 kg and its timer was skipped
- **THEN** the tracking screen shows bench press on a set that is still open, and set 1 with 8 reps and 60 kg when the user steps back to it

#### Scenario: No session for the plan
- **WHEN** the tracking route is opened for a plan that has no in-progress session
- **THEN** a message says there is no session in progress for this plan and no session is created

#### Scenario: Elapsed minutes beside the title
- **WHEN** the tracking screen opens for a session that started 12 minutes ago
- **THEN** "12 min" is shown next to the plan title

#### Scenario: Elapsed minutes keep updating
- **WHEN** the screen stays open with no rest timer running and one more minute passes
- **THEN** the figure advances to "13 min" without any user action

#### Scenario: Just started
- **WHEN** the session started a few seconds ago
- **THEN** "1 min" is shown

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
Rest timers SHALL run in order within each exercise (sets in order); exercises SHALL NOT wait for one another, so they can be tracked in any order or interleaved. Each timer SHALL be started by the user and SHALL offer a skip control. A timer SHALL be startable or skippable only when it has not been started or skipped, no timer of the session is running or ringing, and every earlier timer of the same exercise has finished or been skipped. A running timer SHALL show its remaining time and a bar that fills from left to right as the rest elapses (empty before the timer starts). Skipping a timer SHALL complete its set without running the timer.

On reaching zero a timer SHALL start ringing: its set is completed, the device SHALL vibrate in a repeating pattern (no sound), and the timer SHALL show a stop control in place of its start control. Ringing SHALL end when the user presses the stop control, when the user presses the volume-down button (on Android, without changing the volume), or when the app leaves the foreground (for example when the power button turns the screen off) or the tracking screen is left. A timer that reached zero while the app was away SHALL be finished without ringing. A finished or skipped timer SHALL show a full bar styled as exhausted and SHALL NOT be startable again, unless its set is un-recorded (see "Holding a finished timer un-records its set").

#### Scenario: Later timer is locked until earlier ones are finished or skipped
- **WHEN** the timer of set 1 of the first exercise has neither finished nor been skipped
- **THEN** the start and skip controls of the first exercise's later timers are disabled, and set 1 of the second exercise can be started or skipped

#### Scenario: Only one timer at a time
- **WHEN** a timer is running or ringing
- **THEN** no other timer of the session, in any exercise, can be started or skipped

#### Scenario: Skipping unlocks the next timer
- **WHEN** the user skips set 1's timer
- **THEN** set 1 is completed with its displayed reps and weight, its timer shows as exhausted, and set 2's timer becomes startable

#### Scenario: Interleaving exercises
- **WHEN** the user skips set 1 of exercise A, then skips set 1 of exercise B, then starts set 2 of exercise A
- **THEN** both set 1s are recorded, set 2 of A is running, and set 2 of B stays startable once A's timer is over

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
Each exercise's feedback field SHALL show the session's feedback (prefilled from the chain's last session), SHALL record the user's edits, and SHALL offer a clear button that empties and records the field as empty. An edit SHALL be recorded each time it ends: when the field loses focus, when the user presses Enter (which ends the edit and closes the keyboard instead of inserting a line break), and when the keyboard is closed while the field is focused. An untouched prefilled value SHALL remain recorded as-is. Once every timer of the exercise is consumed (finished, ringing or skipped, so every set is recorded), the field SHALL be view-only: it SHALL show the feedback without accepting input, and the clear button SHALL NOT be offered. Text typed until that moment SHALL be recorded. This includes resuming a session whose exercise is already fully recorded. When one of the exercise's sets is un-recorded, the field SHALL become editable again, with its clear button, until every timer is consumed again, at which point the text it holds SHALL be recorded again.

#### Scenario: Clearing feedback
- **WHEN** the user taps the clear button of a prefilled feedback field
- **THEN** the field is empty and the exercise's feedback is recorded as empty

#### Scenario: Recorded when focus moves away
- **WHEN** the user types "Felt heavy" in an exercise's feedback field and then taps another field or control
- **THEN** "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Enter ends the edit
- **WHEN** the user types "Felt heavy" in a feedback field and presses Enter
- **THEN** no line break is added, the keyboard closes, the field is no longer focused, and "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Closing the keyboard ends the edit
- **WHEN** the user types "Felt heavy" in a feedback field and closes the keyboard (Android back or the keyboard's hide key) without leaving the field
- **THEN** the field is no longer focused and "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Every edit is recorded
- **WHEN** the user records "Felt heavy" by pressing Enter, then focuses the field again, changes the text to "Felt light" and closes the keyboard
- **THEN** the exercise's feedback is recorded as "Felt light"

#### Scenario: Existing line breaks are kept
- **WHEN** the session's prefilled feedback contains a line break and the user does not edit it
- **THEN** the field shows it over two lines and it stays recorded unchanged

#### Scenario: Feedback locks with the exercise's last timer
- **WHEN** the timer of an exercise's last set is skipped, or reaches zero, while its other sets are recorded
- **THEN** that exercise's feedback field no longer accepts input and has no clear button, while other exercises' fields stay editable

#### Scenario: Text being typed is kept
- **WHEN** the user is typing feedback for an exercise and its last timer reaches zero
- **THEN** the typed text is recorded as the exercise's feedback and shown read-only

#### Scenario: Locked after resuming
- **WHEN** the user resumes a session in which every set of an exercise is recorded
- **THEN** that exercise's feedback field is view-only

#### Scenario: Un-recording unlocks the feedback
- **WHEN** every set of an exercise is recorded, its feedback is view-only, and the user un-records its last set by holding the set's badge
- **THEN** the feedback field accepts input and offers its clear button; when that set's timer is consumed again, the text the field holds is recorded and the field is view-only again

### Requirement: Completing from the tracking screen
The tracking screen's complete action SHALL ask for confirmation when any set has no recorded row, stating how many; without confirmation nothing SHALL change. On completion (directly, or after confirmation) the screen SHALL end the session and return the user to the home screen. Completing SHALL record every set that has no row, in order, with 0 reps and the weight currently shown for it (its seed when untouched, else 0), so unrecorded sets are never left in the middle of recorded ones. A set whose timer is idle or still running at that moment has no row: it SHALL be counted in the confirmation and recorded with 0 reps, as a skipped set.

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

#### Scenario: Running timer counts as skipped
- **WHEN** set 2's timer is running with 8 reps at 60 shown, and the user taps complete and confirms
- **THEN** the confirmation counted set 2, and set 2 is recorded with 0 reps at 60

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
When a set's rest timer reaches zero and rings, the block of its exercise SHALL show that set, sliding to it from whichever set it was showing, so its stop control is visible. When the alarm stops (finished), when the timer is skipped, or when it ended while the app was away, the block SHALL slide to the set after it, whichever set it was showing. On the last set the block SHALL show that last set. It SHALL NOT slide on while the timer is running or ringing.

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
- **WHEN** set 1's timer is running and the user steps to set 3, then set 1's timer reaches zero and rings
- **THEN** the block slides to set 1 with its stop control visible, and once the alarm is stopped it slides to set 2

### Requirement: Holding a running timer resets it
Holding the badge of a running timer for half a second SHALL reset that timer to its not-started state: the countdown stops, the bar empties, its set stays unrecorded and editable with the reps and weight it shows, and nothing is written. The timer SHALL then be startable or skippable again under the usual order rules. A shorter press SHALL do nothing before the timer's final countdown (during it, a tap ends the rest, see "A running timer can be ended in its last seconds"). The reset SHALL be confirmed by a firm haptic pulse as soon as the hold is recognised. A ringing timer SHALL NOT react to holding; a finished or skipped timer reacts only as described in "Holding a finished timer un-records its set".

#### Scenario: Reset a running timer
- **WHEN** set 2's timer is running and the user holds its badge for half a second
- **THEN** set 2's timer shows its start and skip controls with an empty bar and the full rest time, set 2 is not recorded, its reps and weight are still editable, and the device gives a haptic pulse

#### Scenario: Short press does nothing
- **WHEN** the user taps the badge of a running timer before its final countdown
- **THEN** the timer keeps running and the device gives no haptic pulse

#### Scenario: Another timer can start after a reset
- **WHEN** a timer of exercise A is reset by holding its badge
- **THEN** no timer is running, so set 1 of exercise B can be started

### Requirement: Weight is easy to read while tracking
On the tracking screen the weight shown next to the slider SHALL be set larger and bolder than the reps label, so it can be read at a glance during a workout. Its size SHALL NOT change between the editable and read-only states, and a weight of up to three decimals SHALL fit without wrapping or truncation.

#### Scenario: Weight larger than reps
- **WHEN** the tracking screen shows a set with 8 reps at 62.5
- **THEN** "62.5" is displayed in a larger type than "8 reps"

#### Scenario: Long weight fits
- **WHEN** the set's weight is 102.125
- **THEN** the whole value is shown on one line next to the slider

### Requirement: The screen follows the exercise to work on
The tracking screen SHALL bring an exercise into view at two moments:
- When a timer reaches zero and rings: that timer's own exercise.
- When a timer is consumed and its block slides on (its alarm stopped, or the timer skipped):
  - If the consumed set was not the exercise's last, that exercise.
  - If it was the last, the next exercise in plan order with at least one unconsumed timer.
  - If no later exercise has one, the exercise itself; earlier exercises are never chosen.

When the exercise chosen this way is a different exercise, its block SHALL also slide to its first set with an unconsumed timer, whichever set it was showing.

#### Scenario: Next set of the same exercise
- **WHEN** the user skips set 1 of Bench (3 sets) after scrolling Bench partly off screen
- **THEN** the screen scrolls so Bench is in view

#### Scenario: Last set moves to the next unfinished exercise
- **WHEN** plan order is Bench, Row, Squat, Row is fully recorded, and Bench's last timer is skipped
- **THEN** the screen brings Squat into view

#### Scenario: Next exercise opens on its first open set
- **WHEN** Row's set 1 is recorded and its block was left showing set 3, and Bench's last timer rings and its alarm is stopped (or Bench's last timer is skipped)
- **THEN** the screen brings Row into view and Row's block shows set 2

#### Scenario: No later unfinished exercise
- **WHEN** Squat is the last exercise and its last timer is skipped while Bench still has open sets
- **THEN** the screen brings Squat into view, not Bench

#### Scenario: Ringing brings its exercise into view, stop moves on
- **WHEN** the user has scrolled Bench out of view and Bench's last timer reaches zero and rings, with Row still unfinished
- **THEN** the screen brings Bench into view with its ringing set shown, and once the alarm is stopped it brings Row into view

### Requirement: Bringing an exercise into view
Bringing an exercise into view SHALL scroll only when its card is not fully visible in the scrolling area. It SHALL then scroll, animated, so the card is centred in that area. A card taller than the area SHALL be aligned to the area's top. The scroll SHALL stay within the content's bounds.

#### Scenario: Already visible
- **WHEN** the card to bring into view is fully visible
- **THEN** the screen does not scroll

#### Scenario: Below the visible area
- **WHEN** the card lies partly or wholly below the visible area
- **THEN** the screen scrolls so the card's centre is at the centre of the visible area, or as close as the content allows

### Requirement: Opening the tracking screen shows the current exercise
When the tracking screen is opened or returned to, it SHALL bring into view the first exercise in plan order with at least one unconsumed timer. It SHALL NOT scroll when every timer is consumed, or when that exercise is already fully visible.

#### Scenario: Resume an interleaved session
- **WHEN** Bench and Row are fully recorded and the user resumes a session whose third exercise, Squat, is below the visible area
- **THEN** the screen scrolls to bring Squat into view

#### Scenario: Fresh session
- **WHEN** a session is opened with nothing recorded and the first exercise visible
- **THEN** the screen does not scroll

### Requirement: A running timer can be ended in its last seconds
The last 10 seconds of a running timer (all of it when its rest is 10 seconds or less) SHALL be its final countdown. During it, a tap on the running badge SHALL end the timer at once as done, without ringing: its set is recorded with the reps and weight it shows and the card moves on as when a timer ends while the screen is away. Before the final countdown a tap SHALL do nothing. Holding the badge SHALL still reset the timer, in or out of the final countdown.

#### Scenario: Tap in the last seconds ends the rest
- **WHEN** set 2's timer is running with 8 seconds left and the user taps its badge
- **THEN** set 2 is recorded with its shown reps and weight, its timer shows as done, the device does not vibrate, and the card moves on to set 3

#### Scenario: Tap before the last seconds does nothing
- **WHEN** set 2's timer is running with 40 seconds left and the user taps its badge
- **THEN** the timer keeps running and nothing is recorded

#### Scenario: Short rest is entirely the final countdown
- **WHEN** a timer with a 10-second rest has just started and the user taps its badge
- **THEN** the timer ends as done and its set is recorded

#### Scenario: Hold still resets
- **WHEN** set 2's timer is running with 8 seconds left and the user holds its badge for half a second
- **THEN** the timer is reset to idle and set 2 is not recorded

#### Scenario: Next timer is free at once
- **WHEN** the user ends a timer early
- **THEN** no timer is running, so the next startable timer can be started immediately

### Requirement: The final countdown turns red gradually
During a running timer's final countdown, its bar fill and its badge SHALL change colour smoothly from the accent colour to the alarm red, proportionally to the time elapsed in the final countdown, reaching full red at zero. Before the final countdown they SHALL be in the accent colour.

#### Scenario: Halfway through the final countdown
- **WHEN** a running timer has 5 seconds left
- **THEN** its bar fill and badge show a colour halfway between the accent and the alarm red

#### Scenario: Before the final countdown
- **WHEN** a running timer has 30 seconds left
- **THEN** its bar fill and badge are in the accent colour

### Requirement: A ringing timer shows a red spinning hourglass
A ringing timer SHALL show the spinning hourglass on a red round badge in place of a separate stop icon, labelled "Stop alarm" for assistive technologies. Tapping it SHALL stop the alarm at once (the vibration ends and the timer is done, as with the existing stop control); the hourglass SHALL then complete the half turn it is in and stop, after which the badge shows the done state. Every other way of ending the ringing (volume-down, the app leaving the foreground, leaving the screen) SHALL end it the same way.

#### Scenario: Ringing shows the red hourglass
- **WHEN** a running timer reaches zero in the foreground
- **THEN** its badge is red with the hourglass still turning, and the device vibrates repeatedly

#### Scenario: Tap stops and winds down
- **WHEN** the user taps a ringing timer's red hourglass badge mid-turn
- **THEN** the vibration stops at once, the set stays recorded, the hourglass finishes its half turn and stops, the badge then shows the done check, and only then does the card move on to the next set (and the screen to the next exercise when that was the exercise's last set)

#### Scenario: Volume-down winds down the same way
- **WHEN** a timer is ringing on Android and the user presses volume-down
- **THEN** the vibration stops and the red hourglass finishes its half turn before the done check appears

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

### Requirement: Holding Skip skips the set with 0 reps
Holding the Skip control of a rest timer for half a second SHALL set that set's shown reps to 0 and then skip its timer: the set is recorded with 0 reps and the weight it shows, becomes completed and read-only, and the exercise card moves on exactly as for a tapped Skip. The hold SHALL be allowed exactly when a tapped Skip is, and a disabled Skip SHALL ignore it. A tap SHALL keep skipping with the reps shown. The hold SHALL be confirmed by a firm haptic pulse as soon as it is recognised, and still take effect when the device has no haptics. The Skip control SHALL tell assistive technologies about the hold and offer it as an accessibility action.

#### Scenario: Hold records a not-performed set
- **WHEN** set 2 shows 8 reps at 60, its timer is idle and startable, and the user holds its Skip control for half a second
- **THEN** set 2 is recorded with 0 reps and 60, its timer shows as skipped, the card moves on to set 3, and the device gives a haptic pulse

#### Scenario: Tap still keeps the reps
- **WHEN** set 2 shows 8 reps and the user taps its Skip control
- **THEN** set 2 is recorded with 8 reps

#### Scenario: Short press is a tap
- **WHEN** the user presses Skip for less than half a second
- **THEN** the set is skipped with the reps shown, as for a tap, and no haptic pulse is given

#### Scenario: Disabled Skip ignores the hold
- **WHEN** another timer of the session is running and the user holds set 2's Skip control
- **THEN** nothing changes and set 2 keeps its reps

#### Scenario: Shown as skipped in Replay
- **WHEN** a set skipped by holding is viewed in the session's Replay
- **THEN** it reads as skipped, with no reps

#### Scenario: Accessibility action
- **WHEN** an assistive technology triggers the Skip control's "Skip set with 0 reps" action on an enabled Skip
- **THEN** the set is recorded with 0 reps, as for a hold

### Requirement: A running timer's bar shows the real elapsed time
While a rest timer runs, its bar SHALL be filled to the time elapsed since it started divided by the rest time, measured in real time, so that it always agrees with the remaining time shown. This SHALL hold after the device was locked or asleep, after the app was in the background, and after the tracking screen was left and reopened.

#### Scenario: Bar matches the label after a lock
- **WHEN** a 120 s timer is started, the device is locked and sleeps for 60 s, and is then unlocked
- **THEN** the label shows about 1:00 and the bar is about half full

#### Scenario: Bar after returning from the background
- **WHEN** a 90 s timer has run for 30 s, the app goes to the background and returns 45 s later
- **THEN** the label shows 0:15 and the bar is about five sixths full

#### Scenario: No jump at the end
- **WHEN** a running timer reaches zero after the device slept during it
- **THEN** the bar was already full or nearly full just before ringing, not well short of it

#### Scenario: Reopened screen
- **WHEN** the user leaves the tracking screen while a 60 s timer runs and reopens it 20 s later
- **THEN** the bar is one third full

### Requirement: Holding a finished timer un-records its set
Holding the badge of a finished or skipped timer for half a second SHALL un-record its set, when that set is the last recorded set of its exercise and no later timer of the exercise is running or ringing. The set's recorded reps and weight SHALL be removed, its timer SHALL return to the not-started state, and the set SHALL be editable again, showing the reps and weight it was recorded with. The exercise's set count does not change. No confirmation SHALL be asked.

#### Scenario: Un-record a skipped set
- **WHEN** sets 1 and 2 of an exercise are recorded (set 2 skipped with 8 reps at 60), set 3's timer is not started, and the user holds set 2's badge for half a second
- **THEN** set 2 is no longer recorded, its timer shows its start and skip controls with an empty bar and the full rest time, and its reps (8) and weight (60) are shown and editable

#### Scenario: Un-record a done set
- **WHEN** the last recorded set of an exercise finished by reaching zero and its alarm was stopped, and the user holds its "Done" badge for half a second
- **THEN** that set is no longer recorded and its timer is startable again under the usual order rules

#### Scenario: Earlier finished set does not react
- **WHEN** sets 1 and 2 of an exercise are recorded and the user holds set 1's badge
- **THEN** nothing changes and set 1 stays recorded

#### Scenario: Not while the next timer runs
- **WHEN** set 1 is recorded, set 2's timer is running, and the user holds set 1's badge
- **THEN** nothing changes: set 1 stays recorded and set 2's timer keeps running

#### Scenario: Ringing timer does not react
- **WHEN** a timer is ringing and the user holds its stop control
- **THEN** its set is not un-recorded

#### Scenario: Short press does nothing
- **WHEN** the user taps the badge of the last recorded set
- **THEN** the set stays recorded and the device gives no haptic pulse

#### Scenario: Card and other exercises stay put
- **WHEN** the user un-records a set
- **THEN** the exercise's card keeps showing that set, the screen does not scroll, and no other exercise's set or timer changes

#### Scenario: Un-recorded set is open after resuming
- **WHEN** the user un-records a set, leaves the tracking screen and returns
- **THEN** the set is open, its timer is startable when nothing else runs, and it shows its seed like any other unrecorded set

### Requirement: Un-recording gives haptic feedback
Un-recording a set by holding its badge SHALL be confirmed by a firm haptic pulse as soon as the hold is recognised: a short vibration at the device's full default strength, clearly felt while holding the phone, not a subtle system tick. A hold that is not allowed (on an earlier finished set, while a later timer of the exercise runs or rings, or on a ringing timer) SHALL NOT give a pulse. When the device cannot give haptic feedback, the action SHALL still take effect.

#### Scenario: Pulse on un-record
- **WHEN** the user holds the badge of the last recorded set of an exercise for half a second
- **THEN** the device gives a haptic pulse as soon as the hold is recognised, and the set is un-recorded

#### Scenario: Haptics unavailable
- **WHEN** the device has haptic feedback turned off or unsupported and the user un-records a set or resets a running timer
- **THEN** the set is un-recorded or the timer reset as usual

#### Scenario: The pulse is clearly felt
- **WHEN** the user resets a running timer, skips with 0 reps or un-records a set by holding
- **THEN** the phone gives a short vibration as strong as a notification buzz, not a soft key click

### Requirement: The shown set shows the RIR target
The tracking screen SHALL show, directly below the shown set's number of reps and centred on it, the exercise's RIR target as "RIR <n>" (for example "RIR 2"), not beside the reps buttons. It SHALL be the same for every set of the exercise, SHALL be shown whether the set is open or completed, and SHALL be display-only: it has no control and nothing about it is recorded in the session.

#### Scenario: Target shown by the reps
- **WHEN** the tracking screen shows set 1 of an exercise whose RIR target is 2
- **THEN** "RIR 2" is shown directly below that set's number of reps, between the "−" and "+" buttons

#### Scenario: Same target on every set
- **WHEN** the user steps from set 1 to set 3 of that exercise
- **THEN** set 3 also shows "RIR 2"

#### Scenario: Completed set keeps the target
- **WHEN** a set has been completed and is read-only
- **THEN** it still shows "RIR 2" below its number of reps

### Requirement: The weight slider's track is easy to see
The weight slider's track SHALL be 6 dp thick with rounded ends. Its filled part SHALL run from the track's start to the centre of the thumb, in the accent colour on an editable set and in the secondary text colour on a read-only set, and the rest of the track SHALL be drawn in a fainter track colour. The thumb's size, its position for a weight and the drag behaviour SHALL be unchanged.

#### Scenario: Thick track
- **WHEN** a set's weight slider is shown
- **THEN** its track is 6 dp thick, with rounded ends

#### Scenario: Filled part follows the thumb
- **WHEN** the weight is at the middle of the slider's range, and then the user drags it to the top of the range
- **THEN** the filled part first ends under the thumb at the middle, then fills the whole track

#### Scenario: Read-only set
- **WHEN** a completed set's slider is shown
- **THEN** its filled part and thumb are in the secondary text colour, on the same 6 dp track

### Requirement: A hold acts as soon as it is recognised
A hold on a rest-timer control (reset a running timer, skip with 0 reps, un-record the last finished set) SHALL take effect, with its pulse, when the hold time is reached with the finger still in place, without waiting for it to lift. Lifting afterwards SHALL do nothing, and the next tap or hold on any control SHALL work as usual. Accessibility actions SHALL still act at once.

#### Scenario: Acts while the finger is down
- **WHEN** the user holds a running timer's badge for half a second and keeps the finger down
- **THEN** the device gives a haptic pulse and the timer is reset at once

#### Scenario: Lifting after a hold is not a tap
- **WHEN** the user holds set 2's Skip past the half second and then lifts the finger
- **THEN** set 2 is recorded with 0 reps once, and the lift skips or starts nothing else

#### Scenario: A control appearing under the finger ignores it
- **WHEN** a hold replaces the held badge with Skip and Start, and the finger lifts over one of them
- **THEN** neither is pressed

#### Scenario: Finger moved before the hold time
- **WHEN** the finger moves clearly away from where it went down, or starts scrolling the screen, before the half second
- **THEN** the hold does not take effect and no pulse is given

#### Scenario: Skip after a hold-skip
- **WHEN** the user holds set 2's Skip until it acts, lets go, and then taps set 3's Skip
- **THEN** set 3 is skipped by that first tap

#### Scenario: Start after a hold-reset
- **WHEN** the user holds a running timer's badge until it resets, lets go, and then taps Start
- **THEN** that first tap starts the timer again

#### Scenario: Hold after a hold
- **WHEN** the user holds a Skip until it acts, lets go, and holds the next set's Skip
- **THEN** the next set is skipped with 0 reps too

### Requirement: Tracking screen shows placeholders while it slides in
While the tracking screen is sliding in, it SHALL show the workout's header, the "Complete workout" button and one plain placeholder block per exercise, with no controls inside the blocks. The exercise cards SHALL replace the blocks once the screen has arrived, and the screen SHALL then bring the current exercise into view.

#### Scenario: Starting a workout with three exercises
- **WHEN** the user taps the card of a plan with three exercises
- **THEN** the screen slides in with the header, three placeholder blocks and the button, then shows the three cards

#### Scenario: Resuming mid-workout
- **WHEN** the user resumes a session whose first two exercises are done
- **THEN** once the cards appear, the third exercise is brought into view

#### Scenario: Opened with no transition
- **WHEN** the tracking screen is opened by a link, with no slide
- **THEN** the cards still appear shortly after
