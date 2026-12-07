## MODIFIED Requirements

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
