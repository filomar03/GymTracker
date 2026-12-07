# Spec Delta

## ADDED Requirements

### Requirement: The hourglass turns in step with the countdown
While a rest timer runs, its hourglass SHALL make one half turn per second of the countdown, each turn ending when the remaining time shown changes to the next second, within 50 ms (about three frames). Its position SHALL follow real time, so it stays in step after the device was locked or asleep, after the app was in the background, and after the tracking screen was left and reopened. While the timer rings, the hourglass SHALL keep the same once-a-second cadence.

#### Scenario: In step at the start
- **WHEN** a 90 s timer is started
- **THEN** each time the label changes (1:29, 1:28, ...) a half turn of the hourglass ends within 50 ms of it

#### Scenario: Still in step later in the rest
- **WHEN** a 90 s timer has run for 60 s
- **THEN** the hourglass's half turns still end on the label's changes, with no drift built up since the start

#### Scenario: In step after a lock
- **WHEN** a 120 s timer is started, the device is locked for 45 s and then unlocked
- **THEN** the hourglass's next half turn ends when the label changes, as before the lock

#### Scenario: Reopened screen
- **WHEN** the user leaves the tracking screen while a timer runs and reopens it a few seconds later
- **THEN** the hourglass is shown mid-way through the turn that matches the remaining time, not restarted from upright at a random moment

#### Scenario: Ringing keeps the cadence
- **WHEN** a running timer reaches zero in the foreground and rings
- **THEN** its red hourglass keeps making one half turn per second, the first ending about one second after zero

### Requirement: A ringing timer's hourglass stops at once
A ringing timer SHALL show the spinning hourglass on a red round badge in place of a separate stop icon, labelled "Stop alarm" for assistive technologies. Tapping it SHALL stop the alarm at once (the vibration ends and the timer is done, as with the existing stop control), and the badge SHALL show the done check at once: the hourglass does not finish the turn it is in. Every other way of ending the ringing (volume-down, the app leaving the foreground, leaving the screen) SHALL end it the same way.

#### Scenario: Ringing shows the red hourglass
- **WHEN** a running timer reaches zero in the foreground
- **THEN** its badge is red with the hourglass still turning, and the device vibrates repeatedly

#### Scenario: Tap stops at once
- **WHEN** the user taps a ringing timer's red hourglass badge mid-turn
- **THEN** the vibration stops at once, the set stays recorded, the badge shows the done check in the next frame with no further hourglass motion, and the card moves on to the next set at once (and the screen to the next exercise when that was the exercise's last set)

#### Scenario: Volume-down stops the same way
- **WHEN** a timer is ringing on Android and the user presses volume-down
- **THEN** the vibration stops and the done check replaces the red hourglass at once

## MODIFIED Requirements

### Requirement: Block advances when a set's timer is over
When a set's rest timer reaches zero and rings, the block of its exercise SHALL show that set, sliding to it from whichever set it was showing, so its stop control is visible. When the alarm stops (finished), when the timer is skipped, or when it ended while the app was away, the block SHALL slide to the set after it at once, whichever set it was showing. On the last set the block SHALL show that last set. It SHALL NOT slide on while the timer is running or ringing.

#### Scenario: Skip moves to the next set
- **WHEN** the block shows "Set 1 / 3" and the user skips its timer
- **THEN** set 1 is recorded and read-only and the block slides to "Set 2 / 3"

#### Scenario: Ringing waits for stop
- **WHEN** the timer of the shown set reaches zero and rings
- **THEN** the block stays on that set, read-only, until the user presses stop, then slides to the next set at once, with no wait for an animation

#### Scenario: Last set stays
- **WHEN** the block shows the last set and its timer finishes
- **THEN** the block stays on the last set

#### Scenario: Viewing another set
- **WHEN** set 1's timer is running and the user steps to set 3, then set 1's timer reaches zero and rings
- **THEN** the block slides to set 1 with its stop control visible, and once the alarm is stopped it slides to set 2

## REMOVED Requirements

### Requirement: A ringing timer shows a red spinning hourglass
**Reason**: Its wind-down (the hourglass finishing its half turn before the done check, and the card waiting for it) is dropped at the user's request.
**Migration**: Replaced by "A ringing timer's hourglass stops at once", which keeps the red turning badge and its stop paths and shows the done check as soon as the alarm stops.
