## ADDED Requirements

### Requirement: A hold acts when the finger lifts
A hold on a rest-timer control (resetting a running timer, skipping with 0 reps, un-recording the last finished set) SHALL be recognised after the hold time, with its pulse given at once while the finger is still down, and SHALL take effect when the finger lifts. After any hold, the next tap or hold on any control of the screen SHALL work as usual. Accessibility actions SHALL still act at once.

#### Scenario: Skip after a hold-skip
- **WHEN** the user holds set 2's Skip until the pulse, lets go, and then taps set 3's Skip
- **THEN** set 2 is recorded with 0 reps when the finger lifts, and set 3 is skipped by the tap

#### Scenario: Start after a hold-reset
- **WHEN** the user holds a running timer's badge until the pulse, lets go, and then taps Start
- **THEN** the timer is reset when the finger lifts, and the tap starts it again

#### Scenario: Nothing changes before the finger lifts
- **WHEN** the user holds a running timer's badge past the pulse and keeps the finger down
- **THEN** the timer keeps running until the finger lifts, and is reset then

#### Scenario: Hold after a hold
- **WHEN** the user un-records the last finished set by holding its badge and then holds the next set's Skip
- **THEN** both holds take effect
