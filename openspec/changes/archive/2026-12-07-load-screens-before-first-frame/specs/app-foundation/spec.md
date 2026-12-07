# Spec Delta

## ADDED Requirements

### Requirement: Pushed screens do not arrive blank
The session, plan view and tracking screens SHALL have their stored data from their first frame, so that none of them slides in as an empty screen. Each SHALL still reload when the user returns to it, and a load failure or a missing record SHALL be reported as before.

#### Scenario: Opening a screen
- **WHEN** the user opens a session, a plan view or the tracking screen
- **THEN** the screen is not blank at any point of the slide

#### Scenario: Returning to a screen
- **WHEN** data changes on a deeper screen and the user goes back
- **THEN** the screen shows the new data

#### Scenario: Load failure on opening
- **WHEN** the data cannot be read as the screen opens
- **THEN** the same error dialog as before is shown, once
