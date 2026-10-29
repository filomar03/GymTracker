## ADDED Requirements

### Requirement: Session timestamps are stored in UTC
A session's start and end times SHALL be stored as UTC ISO-8601 instants and SHALL be handed to screens as those same instants. Any date or time derived from them for the user SHALL be computed in the device's local timezone.

#### Scenario: Start time stored in UTC
- **WHEN** a session is started at 00:30 on 29 October 2026 on a device in UTC+1
- **THEN** its stored start time is 23:30 UTC on 28 October 2026

#### Scenario: Instants returned unchanged
- **WHEN** a screen reads that session's start time
- **THEN** it receives the stored UTC instant, which formats as 00:30 on 29 October in UTC+1

### Requirement: Session day is the local calendar day
The service reads that list the days of a month with sessions and the sessions of a day SHALL group a session by the calendar day of its start time in the device's current timezone, not by the UTC date.

#### Scenario: After midnight ahead of UTC
- **WHEN** on a device in UTC+1 a session started at 00:30 on 29 October (23:30 UTC on 28 October)
- **THEN** 29 October, not 28 October, is among the days returned for October, and the session is returned for 29 October only

#### Scenario: Late evening behind UTC
- **WHEN** on a device in UTC-5 a session started at 23:30 on 28 October (04:30 UTC on 29 October)
- **THEN** it belongs to 28 October

#### Scenario: First of the month
- **WHEN** on a device in UTC+1 a session started at 00:30 on 1 November (23:30 UTC on 31 October)
- **THEN** 1 November is among the days returned for November and no day of October is returned for it

#### Scenario: Day with a clock change
- **WHEN** a session started at 23:30 local time on the day the clocks go back (a 25-hour day)
- **THEN** it belongs to that day, not to the next one
