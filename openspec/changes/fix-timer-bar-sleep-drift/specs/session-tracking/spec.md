# Spec Delta

## ADDED Requirements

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
