# Proposal

## Why

Session timestamps are stored in UTC, but the Progress reads take a session's day from the first 10 characters of the UTC text (R-SES-DAY). Everything shown to the user is in local time, so a session started between local midnight and the UTC offset lands on the previous day. For example, a session started at 00:30 on 29 Oct in Italy (UTC+1) is stored as `2026-10-28T23:30:00Z` and highlighted on the 28th. The day screen then reads "28 Oct" above a card that says 00:30, and Home says "Last tracked 29 Oct". On the 1st of a month the session even moves to the previous month's calendar.

## What Changes

- One rule for time: the database stores UTC instants, and every date the user sees or that the app reasons about is in the device's local timezone. Times are converted to UTC when written and back to local time when read.
- Writes are unchanged: `started_at` and `ended_at` already hold `new Date().toISOString()` (UTC).
- A session's day becomes the **local** calendar day of its `started_at` in the device's current timezone, not the UTC date. The Progress calendar (which days and which month), opening a day and the day screen list all follow it.
- Times keep crossing the service boundary as UTC ISO-8601 instants. Screens already format them in local time (start times, "Last tracked", the session header, graph dates). This change does not alter that.
- Existing sessions are corrected retroactively, because their stored instants are right and only the grouping changes. No migration is needed.
- SPEC-LLM.md (the data-model note on dates, and R-SES-DAY) and SPEC.md are updated to match.

Assumption: the day follows the device's **current** timezone, so a session recorded abroad shows on the local day of wherever the phone is now, as its start time already does.

## Capabilities

### New Capabilities

### Modified Capabilities
- `service-layer`: adds the rule that timestamps are stored in UTC and that the day and month session reads group sessions by local calendar day.
- `progress-and-navigation`: adds the requirement that the calendar, day screen and Home agree on a session's local date.

## Impact

- `src/services/tracking.ts`: `getDaySessions` and `getSessionDays` select by UTC bounds of a local day or month and work out each session's local day; header and doc comments.
- No schema change, no migration, no new dependency. Screens are unchanged (the Progress screens already build local `YYYY-MM-DD` keys with `dateKey`).
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
- Builds on `hide-in-progress-from-progress` (its `ended_at IS NOT NULL` filter on the same two reads stays).
