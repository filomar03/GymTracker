## ADDED Requirements

### Requirement: Session dates follow the local timezone
Every date and time shown for a session SHALL be in the device's local timezone, so the Progress calendar, the day screen title, the start time on its card, the session detail header and Home's "Last tracked" line SHALL agree on the same local date.

#### Scenario: Session started just after midnight
- **WHEN** on a device in UTC+1 the user starts a session at 00:30 on 29 October and completes it
- **THEN** 29 October is highlighted on the calendar, opening it shows that session with 29 October in its header, and Home shows "Last tracked 29 Oct"

#### Scenario: Day screen title and card agree
- **WHEN** the day screen lists a session started at 00:30 local time
- **THEN** the screen's title is that session's local date and its card shows 00:30

#### Scenario: Earlier sessions regrouped
- **WHEN** a session was recorded at 00:30 local time before this change and appeared on the previous day
- **THEN** it now appears on its local day, with no data migration
