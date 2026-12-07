# Spec Delta

## REMOVED Requirements

### Requirement: A hold acts when the finger lifts
**Reason**: Waiting for the finger to lift made holds feel unresponsive.
**Migration**: Replaced by "A hold acts as soon as it is recognised"; the guarantee that the next press works moves there.

## ADDED Requirements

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
