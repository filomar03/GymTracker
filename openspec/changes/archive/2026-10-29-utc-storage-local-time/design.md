# Design

## Context

`Session.started_at` and `ended_at` are the only timestamps in the schema, and both are written only in `src/services/tracking.ts`, as `new Date().toISOString()` (always 24 characters: `YYYY-MM-DDTHH:MM:SS.sssZ`). An audit of every date call in `src/` found that the screens already convert instants to local time: `formatStartedAt`, `formatStartTime`, `formatFullDate(new Date(startedAt))`, `formatLastTracked` and the graph's `shortDate`. The calendar also builds its cell keys from local dates with `dateKey`. Durations (`sessionDurationSeconds`) and ordering by `started_at` use instants, so the timezone does not affect them. The only UTC leaks are the two Progress reads, which use `substr(started_at, 1, 10)` and `substr(started_at, 1, 7)`.

## Goals / Non-Goals

**Goals:**
- `getSessionDays` and `getDaySessions` group sessions by the local calendar day, with the same `YYYY-MM-DD` keys the calendar uses.
- One documented rule: UTC is used only in storage, and local time everywhere else.

**Non-Goals:**
- Changing the stored format or the view-model types.
- Remembering the timezone a session was recorded in.

## Decisions

- **Convert the local range to UTC bounds and compare instants.** For a day, the bounds are local midnight of that day and local midnight of the next day. For a month, they are local midnight of the 1st and of the 1st of the next month. Both are turned into UTC with `toISOString()`, and the query uses `started_at >= ? AND started_at < ?`. Because every stored value has the same fixed-width UTC format, comparing the strings is the same as comparing the times. Building the next bound with the `Date` constructor gives the right length for days on which the clocks change (23 or 25 hours).
  - Rejected: SQLite `date(started_at, 'localtime')`. It is a one-line change, but it relies on the SQLite build bundled with expo-sqlite knowing the phone's timezone on both platforms, which we haven't checked.
  - Rejected: a stored `local_day` column. It needs a migration, and filling it in for old rows could only guess, using today's timezone.
  - Rejected: storing local offsets in `started_at`. The table would then hold mixed formats, and sorting by text would break in the hour when the clocks go back.
- **Work out month days in the service.** `getSessionDays` reads the `started_at` values inside the month's bounds, converts each one to its local key with `dateKey(d.getFullYear(), d.getMonth() + 1, d.getDate())`, and returns them distinct and ascending. A month has at most a few dozen rows, so doing this in JS is cheap, and it stays in the service (R-LAYER-2).
- **Put the local-time conversions in `src/utils/date.ts`, next to `dateKey`.** There are three pure helpers: the local `YYYY-MM-DD` key of a stored instant, the UTC bounds of a local day, and the UTC bounds of a local month. `tracking.ts` imports them, so the service keys and the calendar cell keys come from the same `dateKey`. They are date maths with no domain rules, which stay in the service (R-LAYER-2). The file has no imports, so Node 24 can load it directly with `TZ=<zone> node`, which lets us check the helpers in several timezones before the test suite exists.
- **Build local midnight with `setFullYear(year, monthIndex, day)` and `setHours(0, 0, 0, 0)`**, not with `new Date(y, m, d)`, which maps years 0 to 99 to 1900 to 1999. `getSessionDays` accepts years from 0 to 9999.
- **Instants cross the service boundary unchanged.** View models keep their UTC ISO strings, and screens convert them when formatting, as they already do. Converting them to local strings in the service would change `startedAt` (also used as a route param and to match graph points) without any visible benefit. This is how the "converted back to local on read" rule is met.
- **An impossible date returns nothing.** `getDaySessions("2026-02-31")` must not roll over to 3 March. After building the day, check that it still has the requested year, month and day, and return `[]` if it doesn't. That matches today's behaviour, where the substring match returns nothing. A malformed string still throws.

## Risks / Trade-offs

- [The device timezone changes, for example while travelling] → Sessions near midnight move to the local day of the new timezone. This is accepted (see proposal.md, Assumption) and matches how start times are already shown.
- [A future write uses a different timestamp format, such as SQLite's `datetime('now')`] → Comparing strings would no longer order correctly. The UTC `toISOString()` format becomes a documented rule in SPEC-LLM.md, and both writes stay in `tracking.ts`.
- [Midnight does not exist in a few timezones on the day the clocks go forward] → The JS `Date` constructor moves the time to the first valid one, so the bound is still the start of that local day.

## Migration Plan

None. Existing rows already hold correct UTC instants, and they are regrouped as soon as the new code runs. Rolling back restores grouping by UTC day.
