# Spec Delta

## Purpose

Gives developers a trace of what the app does while it runs in development: every service call with its arguments, result and duration, and every user action that triggered it, without changing behaviour or adding any output to release builds.

## ADDED Requirements

### Requirement: Logging is development-only
Log output SHALL be written to the development console only in development builds. In release builds the logger SHALL write nothing, and wrapped functions SHALL be the unwrapped originals, so no log formatting or timing work is done.

#### Scenario: Development build logs
- **WHEN** the app runs in a development build with default settings and the user taps a plan card
- **THEN** the development console shows the user action and the service calls it made

#### Scenario: Release build is silent
- **WHEN** the app runs in a release build and the user performs any action
- **THEN** nothing is written to the console by the logger

### Requirement: Service calls are logged
In development, every public service function (the plan and tracking operations screens call) SHALL log each call with its qualified name, its arguments, a short summary of its result and its duration. A call made from inside another logged call SHALL be shown nested under it. Internal helpers and pure functions used during rendering SHALL NOT be logged.

#### Scenario: A successful call
- **WHEN** the weight of set 3 of the second exercise is changed to 40 in session 12
- **THEN** one service entry shows the update call's name, the arguments 12, 2, 3 and the weight 40, its result, and its duration in milliseconds

#### Scenario: Large results are summarised
- **WHEN** the active plans or the tracking state are read
- **THEN** the entry shows a summary of the result (such as the number of items, or that it is null), not the full value

#### Scenario: Nested calls
- **WHEN** reading the active plans also reads each plan's estimated duration
- **THEN** each estimated-duration entry is shown nested under the active-plans entry

### Requirement: Service errors are logged and rethrown
When a logged service call throws, the logger SHALL log the call's name, arguments, the error message and the duration, and SHALL then rethrow the same error unchanged, so callers handle it exactly as before.

#### Scenario: A rule violation
- **WHEN** starting a session while another one is in progress throws
- **THEN** a warning entry shows the start call and the error message, and the user sees the same alert as without logging

### Requirement: UI actions are logged
In development, each user action handled by a screen or hook (button presses, edits committed, timer start and skip, Complete, dialog choices) and each screen or hook data load on focus SHALL be logged by name with its arguments. Paths that run continuously (the rest-timer tick, typing in a text field) SHALL log only when they change something: a timer expiring, or an alarm being silenced. Every failure that `attempt` shows to the user SHALL also be logged with its title and message.

#### Scenario: A user action and its service calls
- **WHEN** the user skips a rest timer on the tracking screen
- **THEN** an entry for the skip action appears, followed by the service call that records the set

#### Scenario: The timer tick is quiet
- **WHEN** a rest timer is running and no timer expires
- **THEN** no entries are written for the tick

#### Scenario: A failure shown to the user
- **WHEN** an action fails and an alert is shown
- **THEN** an entry with the alert title and the error message is logged

### Requirement: Log level and area filtering
Each entry SHALL have a level (debug, info, warn or error) and an area (service or UI). The minimum level and the enabled areas SHALL be configurable through build-time environment variables. By default, development shows every level and every area. An unrecognised value SHALL fall back to the default.

#### Scenario: Only UI actions
- **WHEN** the areas variable is set to UI only and the app is reloaded
- **THEN** UI action entries are shown and service call entries are not

#### Scenario: Raising the level
- **WHEN** the level variable is set to warn and the app is reloaded
- **THEN** only warnings and errors are shown, such as thrown service errors and failures shown to the user
