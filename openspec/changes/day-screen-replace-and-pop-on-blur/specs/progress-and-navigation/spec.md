## MODIFIED Requirements

### Requirement: Day screen session list
The day screen SHALL be titled with its date and SHALL list the completed sessions that started on that date, oldest first, as cards showing the workout title, the start time, and the duration. Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen in place of the day screen, so that going back from the detail returns to the Progress calendar. Whenever the day screen loses focus (for example by switching tab or by opening a screen over the tabs) it SHALL be removed from the navigation stack, so returning to the Progress tab shows the calendar. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** no card is listed for it

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

#### Scenario: Opening a session replaces the day screen
- **WHEN** the user taps a session card on the day screen and then goes back from the session detail
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Switching tab dismisses the day screen
- **WHEN** the day screen is open and the user taps the Workouts tab, then the Progress tab
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Opening a screen over the tabs dismisses the day screen
- **WHEN** the day screen is open with a session in progress and the user taps the Resume card, then goes back from the tracking screen
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Deleting from the day list keeps the screen
- **WHEN** the user long-presses a card on the day screen and confirms the deletion
- **THEN** the day screen stays open and its list reloads in place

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
- **WHEN** a session is in progress, the Progress day screen is open, and the user taps the Workouts tab, then the Progress tab
- **THEN** the Resume card is shown at every step: on the day screen, on Workouts home, and on the Progress calendar (the day screen was dismissed when it lost focus)

#### Scenario: Card hidden over pushed screens
- **WHEN** a session is in progress and the user opens a screen pushed over the tabs (tracking, create, edit, plan view, session detail)
- **THEN** the Resume card is not shown on that screen

#### Scenario: Card updates after Complete or Discard
- **WHEN** the user completes or discards the in-progress session from the card's hold dialog
- **THEN** the card disappears from every tab screen without switching tabs

#### Scenario: Day screen updates after Complete or Discard from the card
- **WHEN** the day screen for today is open while a session started today is in progress, and the user completes or discards that session from the card's hold dialog
- **THEN** the day screen's list reloads in place: a completed session is now listed with its duration, and a discarded one leaves the list unchanged
