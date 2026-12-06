## ADDED Requirements

### Requirement: Holding Skip skips the set with 0 reps
Holding the Skip control of a rest timer for one second SHALL set that set's shown reps to 0 and then skip its timer: the set is recorded with 0 reps and the weight it shows, becomes completed and read-only, and the exercise card moves on exactly as for a tapped Skip. The hold SHALL be allowed exactly when a tapped Skip is, and a disabled Skip SHALL ignore it. A tap SHALL keep skipping with the reps shown. The hold SHALL be confirmed by a short haptic pulse when it takes effect, and still take effect when the device has no haptics. The Skip control SHALL tell assistive technologies about the hold and offer it as an accessibility action.

#### Scenario: Hold records a not-performed set
- **WHEN** set 2 shows 8 reps at 60, its timer is idle and startable, and the user holds its Skip control for one second
- **THEN** set 2 is recorded with 0 reps and 60, its timer shows as skipped, the card moves on to set 3, and the device gives a haptic pulse

#### Scenario: Tap still keeps the reps
- **WHEN** set 2 shows 8 reps and the user taps its Skip control
- **THEN** set 2 is recorded with 8 reps

#### Scenario: Short press is a tap
- **WHEN** the user presses Skip for less than one second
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
