# Tasks

## 1. Local-time helpers

- [x] 1.1 `src/utils/date.ts`: add the three pure helpers from design.md. They are the local key of a stored instant (via `dateKey`), the UTC `[start, end)` bounds of a local day (with the real-date check), and the UTC bounds of a local month (both built with `setFullYear`/`setHours`). Verify with a scratch script outside the repo, run under `TZ=Europe/Rome` and `TZ=America/New_York`. It must show that `2026-10-28T23:30:00.000Z` keys to `2026-10-29` in Rome, that `2026-10-29T03:30:00.000Z` keys to `2026-10-28` in New York, that the day bounds of `2026-10-25` in Rome span 25 hours, that the bounds of `2026-11` in Rome start at `2026-10-31T23:00:00.000Z`, and that `2026-02-31` is rejected

## 2. Services

- [x] 2.1 `getDaySessions`: select with `started_at >= ? AND started_at < ?` on the day's bounds, keep `ended_at IS NOT NULL`, the ordering and the malformed-date throw, and return `[]` for an impossible date. Update its doc comment. Verify with `npx tsc --noEmit`
- [x] 2.2 `getSessionDays`: select `started_at` within the month's bounds (keep `ended_at IS NOT NULL` and the year/month validation), map each row to its local key, and return the keys distinct and ascending. Update its doc comment. Verify with `npx tsc --noEmit`
- [x] 2.3 `src/services/tracking.ts` header: replace "a session's day is the first 10 characters of `started_at`" with the UTC-storage / local-day rule. Verify that `grep -n "substr(" src/services/tracking.ts` finds no remaining day-slicing

## 3. Specs

- [x] 3.1 `guidelines/SPEC-LLM.md`: change the data-model note "Dates are ISO-8601 text" to say that timestamps are stored as UTC `toISOString()` text and that every user-facing date or day calculation uses the device's local timezone. Change R-SES-DAY to "the local calendar day (device's current timezone) of `started_at`". Verify that the §6.1 rows for `getSessionDays`/`getDaySessions` still read correctly
- [x] 3.2 `guidelines/SPEC.md`: matching human-oriented wording (edit only the lines found by searching, per project context)

## 4. Verify

- [x] 4.1 `npx tsc --noEmit` and `npx expo lint` pass
- [x] 4.2 Manually, on the device: an existing session started between 00:00 and 01:00 local now shows on its local day. Then start a session after local midnight (or move the phone's clock), complete it from the Resume card, and check that the highlighted day, the day screen title, the session header and Home's "Last tracked" all show the same local date
