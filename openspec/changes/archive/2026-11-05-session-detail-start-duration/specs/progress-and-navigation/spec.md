## MODIFIED Requirements

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title, its date, the time it started and its duration (end minus start, shown as whole minutes, at least 1, in the same form as on the day screen) next to the date, in the device's local timezone, and a top tab bar with exactly two views, Replay and Graphs. The workout title SHALL be presented as a link: tapping it SHALL open the view screen of the plan version the session belongs to, whether that version is active or archived. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Header shows start time and duration
- **WHEN** a session that started on 29 October 2026 at 14:32 local time and ended 45 minutes later is opened
- **THEN** the header shows the date together with the start time "14:32" and a duration of 45 minutes

#### Scenario: Header follows a date edit
- **WHEN** the user edits the session's end in Replay so the session lasts 60 minutes and saves
- **THEN** the header shows a duration of 60 minutes

#### Scenario: Switching tabs
- **WHEN** the user selects the Graphs tab and then Replay again
- **THEN** the corresponding view is shown each time and the session being viewed does not change

#### Scenario: Unknown session
- **WHEN** the screen is opened for a session id that does not exist
- **THEN** a "Session not found" message is shown and no tab bar is needed

#### Scenario: Title opens the session's plan version
- **WHEN** the user taps the workout title of a session tracked on plan version P
- **THEN** the view screen of P is shown, with the Reactivate control when P is archived and without it when P is active; going back returns to the session
