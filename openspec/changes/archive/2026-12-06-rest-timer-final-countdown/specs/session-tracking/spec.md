## ADDED Requirements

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
- **WHEN** set 2's timer is running with 8 seconds left and the user holds its badge for one second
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

## MODIFIED Requirements

### Requirement: Holding a running timer resets it
Holding the badge of a running timer for one second SHALL reset that timer to its not-started state: the countdown stops, the bar empties, its set stays unrecorded and editable with the reps and weight it shows, and nothing is written. The timer SHALL then be startable or skippable again under the usual order rules. A shorter press SHALL do nothing before the timer's final countdown (during it, a tap ends the rest, see "A running timer can be ended in its last seconds"). The badge of a finished or skipped timer, and a ringing timer, SHALL NOT react to holding.

#### Scenario: Reset a running timer
- **WHEN** set 2's timer is running and the user holds its badge for one second
- **THEN** set 2's timer shows its start and skip controls with an empty bar and the full rest time, set 2 is not recorded, and its reps and weight are still editable

#### Scenario: Short press does nothing
- **WHEN** the user taps the badge of a running timer before its final countdown
- **THEN** the timer keeps running

#### Scenario: Another timer can start after a reset
- **WHEN** a timer of exercise A is reset by holding its badge
- **THEN** no timer is running, so set 1 of exercise B can be started
