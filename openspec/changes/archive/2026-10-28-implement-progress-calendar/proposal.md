# Proposal

## Why

The Progress tab is still a placeholder, so recorded sessions can't be found again after they're completed. The service layer already provides what the calendar and the day screen need (`getSessionDays`, `getDaySessions`). These two screens are the entry points to every past session; the session detail screen (replay and graphs) comes in a later change.

## What Changes

- **Progress tab (`(tabs)/progress/index`):** a month/year picker defaulting to the current month (‹ › arrows to step the month, a separate ‹ › stepper for the year, and a "Today" button that jumps back), and a month calendar laid out as a grid of day circles, weeks starting on Monday. Days with at least one session are highlighted and tappable; today is marked; other days are inert. The calendar reloads whenever the tab gains focus.
- **Tapping a highlighted day:** with exactly one session that day, the session detail screen opens directly; with two or more, the day screen opens.
- **Day screen (`(tabs)/progress/day/[date]`):** titled with the date; lists that day's sessions oldest first as cards (workout title, start time, duration, or "In progress" for an unfinished session); tapping a card opens its session detail screen. Opened directly with a single session (e.g. a deep link), it forwards to that session; with none, it shows "No sessions on this day".
- **Progress stack (`(tabs)/progress/_layout`):** add the stack layout the screen map requires, so the day screen is pushed inside the Progress tab with a back arrow instead of becoming its own tab.
- Session detail (`progress/session/[sessionId]`) stays a placeholder; it is only navigated to.
- No new dependencies; no service, DB, or schema changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `progress-and-navigation`: the "Progress screen" and "Day screen" requirements (defined in `guidelines/SPEC-LLM.md` §8.6–8.7, R-PROG-*, R-DAY-*) are implemented as working screens, with screen-level detail on month/year navigation, the single-session shortcut, in-progress sessions, and empty days.
- `app-foundation`: "App boots and navigates" is modified so the Progress tab and the day screen are working screens.

## Impact

- Affected code: `src/app/(tabs)/progress/index.tsx` and `src/app/(tabs)/progress/day/[date].tsx` (placeholders replaced), new `src/app/(tabs)/progress/_layout.tsx`, `src/app/(tabs)/_layout.tsx` (Progress tab header hidden in favour of the stack's), new components in `src/components/` (month/year picker, month calendar, session card).
- Overlap: `implement-workout-creation`, `-edit`, `-view`, and `implement-session-tracking` are in progress and also modify "App boots and navigates"; this change's delta lists every working screen so far and must not revert their uncommitted edits.
- Dependencies: none added.
