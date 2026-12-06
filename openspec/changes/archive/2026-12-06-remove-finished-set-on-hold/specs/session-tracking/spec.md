## MODIFIED Requirements

### Requirement: Holding a running timer resets it
Holding the badge of a running timer for one second SHALL reset that timer to its not-started state: the countdown stops, the bar empties, its set stays unrecorded and editable with the reps and weight it shows, and nothing is written. The timer SHALL then be startable or skippable again under the usual order rules. A shorter press SHALL do nothing before the timer's final countdown (during it, a tap ends the rest, see "A running timer can be ended in its last seconds"). The reset SHALL be confirmed by a short haptic pulse at the moment it takes effect. A ringing timer SHALL NOT react to holding; a finished or skipped timer reacts only as described in "Holding a finished timer un-records its set".

#### Scenario: Reset a running timer
- **WHEN** set 2's timer is running and the user holds its badge for one second
- **THEN** set 2's timer shows its start and skip controls with an empty bar and the full rest time, set 2 is not recorded, its reps and weight are still editable, and the device gives a haptic pulse

#### Scenario: Short press does nothing
- **WHEN** the user taps the badge of a running timer before its final countdown
- **THEN** the timer keeps running and the device gives no haptic pulse

#### Scenario: Another timer can start after a reset
- **WHEN** a timer of exercise A is reset by holding its badge
- **THEN** no timer is running, so set 1 of exercise B can be started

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

## ADDED Requirements

### Requirement: Holding a finished timer un-records its set
Holding the badge of a finished or skipped timer for one second SHALL un-record its set, when that set is the last recorded set of its exercise and no later timer of the exercise is running or ringing. The set's recorded reps and weight SHALL be removed, its timer SHALL return to the not-started state, and the set SHALL be editable again, showing the reps and weight it was recorded with. The exercise's set count does not change. No confirmation SHALL be asked.

#### Scenario: Un-record a skipped set
- **WHEN** sets 1 and 2 of an exercise are recorded (set 2 skipped with 8 reps at 60), set 3's timer is not started, and the user holds set 2's badge for one second
- **THEN** set 2 is no longer recorded, its timer shows its start and skip controls with an empty bar and the full rest time, and its reps (8) and weight (60) are shown and editable

#### Scenario: Un-record a done set
- **WHEN** the last recorded set of an exercise finished by reaching zero and its alarm was stopped, and the user holds its "Done" badge for one second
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
Un-recording a set by holding its badge SHALL be confirmed by a short haptic pulse at the moment it takes effect. A hold that does not un-record a set SHALL NOT give a pulse. When the device cannot give haptic feedback, the action SHALL still take effect.

#### Scenario: Pulse on un-record
- **WHEN** the user holds the badge of the last recorded set of an exercise for one second
- **THEN** the device gives a haptic pulse as the set is un-recorded

#### Scenario: Haptics unavailable
- **WHEN** the device has haptic feedback turned off or unsupported and the user un-records a set or resets a running timer
- **THEN** the set is un-recorded or the timer reset as usual
