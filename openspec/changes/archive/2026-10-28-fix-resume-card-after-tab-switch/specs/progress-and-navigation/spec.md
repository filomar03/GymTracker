# Spec Delta

## REMOVED Requirements

### Requirement: Resume card is a shared element above the tab bar
**Reason**: Its rule that the card is not shown on nested tab screens was a misconception. Replaced by "Resume card is shared across all tab screens", which shows the card on the Progress day screen too.
**Migration**: None; the new requirement keeps every other behaviour of this one.

## ADDED Requirements

### Requirement: Resume card is shared across all tab screens
While a session is in progress, a single Resume card SHALL be pinned directly above the tab bar on every screen inside the tabs: Workouts home, the Progress calendar and nested tab screens such as the Progress day screen. Like the tab bar, it SHALL stay in place when switching tabs. It SHALL NOT be shown on screens pushed over the tabs. Its appearance, tap (resume) and hold (in-progress choice) SHALL be unchanged.

#### Scenario: Card stays still while switching tabs
- **WHEN** a session is in progress and the user switches from Workouts to Progress
- **THEN** the Resume card remains visible and stationary above the tab bar while the screen content transitions

#### Scenario: Card absent when no session is in progress
- **WHEN** no session is in progress
- **THEN** no Resume card or divider is shown on any tab screen

#### Scenario: Card shown on a nested tab screen
- **WHEN** a session is in progress and the user opens the Progress day screen from the calendar
- **THEN** the Resume card is shown above the tab bar, with the same tap and hold behaviour

#### Scenario: Card shown throughout a tab round trip from the day screen
- **WHEN** a session is in progress, the Progress day screen is open, and the user taps the Workouts tab, then the Progress tab, then goes back from the day screen to the calendar
- **THEN** the Resume card is shown at every step: on Workouts home, on the day screen again, and on the Progress calendar

#### Scenario: Card hidden over pushed screens
- **WHEN** a session is in progress and the user opens a screen pushed over the tabs (tracking, create, edit, plan view, session detail)
- **THEN** the Resume card is not shown on that screen

#### Scenario: Card updates after Complete or Discard
- **WHEN** the user completes or discards the in-progress session from the card's hold dialog
- **THEN** the card disappears from every tab screen without switching tabs

#### Scenario: Day screen updates after Complete or Discard from the card
- **WHEN** the day screen for today is open, it lists the in-progress session, and the user completes or discards that session from the card's hold dialog
- **THEN** the day screen's list reloads in place: a completed session shows its final duration, and a discarded one is no longer listed
