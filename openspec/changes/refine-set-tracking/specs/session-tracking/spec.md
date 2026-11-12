## MODIFIED Requirements

### Requirement: Rest timer controls
Rest timers SHALL run in order within each exercise (sets in order); exercises SHALL NOT wait for one another, so they can be tracked in any order or interleaved. Each timer SHALL be started by the user and SHALL offer a skip control. A timer SHALL be startable or skippable only when it has not been started or skipped, no timer of the session is running or ringing, and every earlier timer of the same exercise has finished or been skipped. A running timer SHALL show its remaining time and a bar that fills from left to right as the rest elapses (empty before the timer starts). Skipping a timer SHALL complete its set without running the timer.

On reaching zero a timer SHALL start ringing: its set is completed, the device SHALL vibrate in a repeating pattern (no sound), and the timer SHALL show a stop control in place of its start control. Ringing SHALL end when the user presses the stop control, when the user presses the volume-down button (on Android, without changing the volume), or when the app leaves the foreground (for example when the power button turns the screen off) or the tracking screen is left. A timer that reached zero while the app was away SHALL be finished without ringing. A finished or skipped timer SHALL show a full bar styled as exhausted and SHALL NOT be startable again.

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
Each exercise's feedback field SHALL show the session's feedback (prefilled from the chain's last session), SHALL record the user's edits, and SHALL offer a clear button that empties and records the field as empty. An untouched prefilled value SHALL remain recorded as-is. Once every timer of the exercise is consumed (finished, ringing or skipped, so every set is recorded), the field SHALL be view-only: it SHALL show the feedback without accepting input, and the clear button SHALL NOT be offered. Text typed until that moment SHALL be recorded. This includes resuming a session whose exercise is already fully recorded.

#### Scenario: Clearing feedback
- **WHEN** the user taps the clear button of a prefilled feedback field
- **THEN** the field is empty and the exercise's feedback is recorded as empty

#### Scenario: Feedback locks with the exercise's last timer
- **WHEN** the timer of an exercise's last set is skipped, or reaches zero, while its other sets are recorded
- **THEN** that exercise's feedback field no longer accepts input and has no clear button, while other exercises' fields stay editable

#### Scenario: Text being typed is kept
- **WHEN** the user is typing feedback for an exercise and its last timer reaches zero
- **THEN** the typed text is recorded as the exercise's feedback and shown read-only

#### Scenario: Locked after resuming
- **WHEN** the user resumes a session in which every set of an exercise is recorded
- **THEN** that exercise's feedback field is view-only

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

## ADDED Requirements

### Requirement: Holding a running timer resets it
Holding the badge of a running timer for one second SHALL reset that timer to its not-started state: the countdown stops, the bar empties, its set stays unrecorded and editable with the reps and weight it shows, and nothing is written. The timer SHALL then be startable or skippable again under the usual order rules. A shorter press SHALL do nothing. The badge of a finished or skipped timer, and a ringing timer, SHALL NOT react to holding.

#### Scenario: Reset a running timer
- **WHEN** set 2's timer is running and the user holds its badge for one second
- **THEN** set 2's timer shows its start and skip controls with an empty bar and the full rest time, set 2 is not recorded, and its reps and weight are still editable

#### Scenario: Short press does nothing
- **WHEN** the user taps the badge of a running timer
- **THEN** the timer keeps running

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
