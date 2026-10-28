# Spec Delta

## ADDED Requirements

### Requirement: Progress calendar navigation
The Progress tab SHALL show a month/year picker above the month calendar, starting at the current month. The picker SHALL let the user step to the previous or next month, step to the previous or next year independently of the month, and return to the current month with one control. The calendar SHALL show every day of the selected month as a circle in a week grid (weeks starting on Monday), mark today's date, and highlight the days on which at least one session started. The calendar SHALL reflect sessions recorded or deleted elsewhere whenever the tab is shown again.

#### Scenario: Opens on the current month
- **WHEN** the user opens the Progress tab
- **THEN** the calendar shows the current month and year, with today marked

#### Scenario: Stepping month and year
- **WHEN** the user steps forward one month from December 2026
- **THEN** the calendar shows January 2027; and stepping back one year from there shows January 2026

#### Scenario: Back to today
- **WHEN** the user has moved to another month or year and uses the today control
- **THEN** the calendar shows the current month again

#### Scenario: Only session days are interactive
- **WHEN** a day of the shown month has no session
- **THEN** its circle is not highlighted and tapping it does nothing

### Requirement: Opening a day
Tapping a highlighted day SHALL open the session detail screen directly when exactly one session started that day, and SHALL open the day screen for that date when two or more did.

#### Scenario: Single session opens directly
- **WHEN** the user taps a highlighted day with exactly one session
- **THEN** that session's detail screen is shown, and going back returns to the calendar

#### Scenario: Several sessions open the day screen
- **WHEN** the user taps a highlighted day with two or more sessions
- **THEN** the day screen for that date is shown

### Requirement: Day screen session list
The day screen SHALL be titled with its date and SHALL list the sessions that started on that date, oldest first, as cards showing the workout title, the start time, and the duration; a session still in progress SHALL show that it is in progress instead of a duration. Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** its card shows that it is in progress instead of a duration

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day
