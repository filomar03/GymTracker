## ADDED Requirements

### Requirement: Resume card is a shared element above the tab bar
While a session is in progress, the app SHALL show a single Resume card pinned directly above the tab bar on both tab root screens (Workouts home and Progress calendar). The card SHALL stay in place when the user switches tabs, moving neither with the outgoing nor the incoming screen, in the same way as the tab bar. The card SHALL NOT be shown on nested screens of a tab, nor on screens pushed over the tabs. Its appearance and its tap (resume) and hold (in-progress choice) behaviour SHALL be unchanged.

#### Scenario: Card stays still while switching tabs
- **WHEN** a session is in progress and the user switches from Workouts to Progress
- **THEN** the Resume card remains visible and stationary above the tab bar while the screen content transitions

#### Scenario: Card absent when no session is in progress
- **WHEN** no session is in progress
- **THEN** no Resume card or divider is shown on either tab

#### Scenario: Card hidden on a nested tab screen
- **WHEN** a session is in progress and the user opens the Progress day screen
- **THEN** the Resume card is not shown until the user returns to the Progress calendar

#### Scenario: Card hidden over pushed screens
- **WHEN** a session is in progress and the user opens a screen pushed over the tabs (tracking, create, edit, plan view, session detail)
- **THEN** the Resume card is not shown on that screen

#### Scenario: Card updates after Complete or Discard
- **WHEN** the user completes or discards the in-progress session from the card's hold dialog
- **THEN** the card disappears from both tabs without switching tabs
