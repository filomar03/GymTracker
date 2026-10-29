## ADDED Requirements

### Requirement: Session in progress is hidden from Progress
A session that is not yet completed SHALL NOT be shown anywhere under Progress: the calendar SHALL NOT highlight a day because of it, tapping a day SHALL count only completed sessions (a day with only the session in progress is inert), the day screen SHALL NOT list it, no session detail (Replay or Graphs) SHALL be reachable for it, and the Graphs view SHALL NOT plot its values. Once it is completed it SHALL appear in all of these; once discarded it SHALL leave no trace. The Resume card SHALL remain the way to reach it meanwhile.

#### Scenario: Calendar ignores the session in progress
- **WHEN** a session started today is in progress and no completed session started today
- **THEN** today is not highlighted and tapping it does nothing

#### Scenario: Completing highlights the day
- **WHEN** the user completes that session from the tracking screen or from the Resume card's hold dialog
- **THEN** today is highlighted on the calendar, without switching tabs when completed from the card

#### Scenario: Graphs ignore the session in progress
- **WHEN** a session of the same plan chain is in progress and the user opens the Graphs tab of an older session
- **THEN** no point is drawn for the session in progress

## MODIFIED Requirements

### Requirement: Day screen session list
The day screen SHALL be titled with its date and SHALL list the completed sessions that started on that date, oldest first, as cards showing the workout title, the start time, and the duration. Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** no card is listed for it

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

### Requirement: Replay view
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and the weight in kg (up to 3 decimals, 0 shown as "0 kg"), and, at the bottom of the card, the recorded feedback when there is any. The view SHALL work for sessions of archived plan versions.

#### Scenario: Recorded values shown
- **WHEN** a session whose exercise has two sets recorded as 8 reps at 60 and 6 reps at 62.5 is opened
- **THEN** the exercise card lists "Set 1" with 8 reps and "60 kg", and "Set 2" with 6 reps and "62.5 kg"

#### Scenario: Zero weight
- **WHEN** a set of the session has a weight of 0
- **THEN** its weight is shown as "0 kg"

#### Scenario: Feedback shown
- **WHEN** an exercise of the session has feedback
- **THEN** the feedback text is shown at the bottom of its card, below the sets, and nothing is shown there when it has none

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
- **WHEN** the day screen for today is open while a session started today is in progress, and the user completes or discards that session from the card's hold dialog
- **THEN** the day screen's list reloads in place: a completed session is now listed with its duration, and a discarded one leaves the list unchanged
