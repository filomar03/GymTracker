# Design

## Context

See proposal.md. Relevant current state:

- `getSessionDays(year, month)` returns the distinct `YYYY-MM-DD` days (ascending) of a month on which a session started, in-progress sessions included. `getDaySessions(date)` returns `SessionSummary[]` (`id`, `workoutTitle`, `startedAt`, `durationSeconds?` absent while in progress), oldest first, archived plans included; it throws on a malformed date. Both are synchronous.
- The day a session belongs to is the first 10 characters of `started_at`, which is written with `toISOString()` (UTC).
- `src/app/(tabs)/` has no `progress/_layout.tsx` (nor `workouts/_layout.tsx`), although the screen map lists both. Without a layout, `progress/day/[date]` is a sibling route of the tab navigator instead of a screen pushed inside the Progress tab.
- `progress/session/[sessionId]` is a root-stack route (outside the tabs) and is still a placeholder.
- Conventions: thin screens, services only, `useFocusEffect` refetch, `Alert.alert` for errors, `ThemedView`/`ThemedText`/`Spacing`/`useTheme`, rounded-12 `backgroundElement` cards, `#3c87f7` accent, `expo-symbols` icons with `accessibilityLabel`s.

## Goals / Non-Goals

**Goals:**
- Working calendar and day screens using only existing services and no new dependencies.
- Presentational components with all state in the screens.

**Non-Goals:**
- No session detail screen (replay/graphs) — separate change.
- No service changes; in particular the UTC day attribution is left as is (see Risks).
- No `workouts/_layout.tsx` (the Workouts tab has no nested routes; out of scope).

## Decisions

### 1. Progress stack layout
- **Choice:** add `src/app/(tabs)/progress/_layout.tsx` as an expo-router `Stack` with `index` titled "Progress" and `day/[date]` (title set by the screen). In `(tabs)/_layout.tsx` the Progress `Tabs.Screen` sets `headerShown: false` so only the stack's header shows (avoiding a double app bar).
- **Why:** matches the screen map and gives the day screen a back arrow inside the tab. Alternative: keep flat routes — rejected, the day screen would not stack under the calendar.

### 2. Calendar state and data
- **Choice:** the screen holds `{ year, month }` (default: today's local year/month) and refetches `getSessionDays(year, month)` on focus and whenever year/month change, storing the result as a `Set<string>`. "Today" is computed from the local clock as `YYYY-MM-DD`.
- **Why:** one cheap synchronous query per visible month; focus refetch picks up sessions completed or discarded elsewhere.

### 3. Month/year picker component
- **Choice:** `src/components/month-year-picker.tsx`, props `{ year, month, onChange(year, month), onToday, isCurrent }`. Two steppers on one row: ‹ month name › and ‹ year ›; month stepping wraps across years (Dec → Jan of the next year); year stepping keeps the month. A "Today" text button, disabled when already on the current month. Month names via `toLocaleDateString(undefined, { month: "long" })`.
- **Why:** the user asked for month arrows plus independent year changes; no native date-picker dependency needed. Alternative: `@react-native-community/datetimepicker` — rejected (new native dependency, and a full date picker is more than month selection needs).

### 4. Month calendar component
- **Choice:** `src/components/month-calendar.tsx`, props `{ year, month, highlighted: Set<string>, today: string, onDayPress(date) }`. Renders a weekday header (Mon–Sun, short localized names) and rows of 7 cells; leading/trailing cells outside the month are empty. Each day is a fixed-size circle: highlighted days filled `#3c87f7` with white text and wrapped in a `Pressable`; today gets a ring (outline) whether or not highlighted; other days are plain text, not pressable. Grid computed from `new Date(year, month - 1, 1).getDay()` shifted to Monday-first.
- **Why:** pure presentational, testable layout; Monday-first matches the user's locale. Alternative: a calendar library — rejected, simple grid, no dependency.

### 5. Opening a day
- **Choice:** on press the calendar screen calls `getDaySessions(date)`: one session → `router.push(`/progress/session/${id}`)`; otherwise → `router.push(`/progress/day/${date}`)`.
- **Why:** deciding at tap time means back from a single session returns to the calendar, never to an auto-forwarding day screen. The day screen also handles the single-session case itself (decision 6) for deep links.

### 6. Day screen
- **Choice:** reads `date`, sets the header title via `<Stack.Screen options={{ title }} />` (localized long date, e.g. "Tue 27 Oct 2026"). Loads `getDaySessions(date)` on focus. Exactly one session on the first load → `router.replace(`/progress/session/${id}`)`; zero → "No sessions on this day"; otherwise a `ScrollView` of `SessionCard`s, each `router.push`ing its session. A malformed date (service throws) shows the error via `Alert.alert` and the empty message.
- **Why:** `replace` keeps the auto-forward out of the back stack; doing it only on the first load avoids forwarding again if the list later shrinks to one while the screen is open.

### 7. Session card component
- **Choice:** `src/components/session-card.tsx`, props `{ workoutTitle, startedAt, durationSeconds?, onPress }`: title (semibold), start time (`toLocaleTimeString` hour + minute), and duration as whole minutes ("≈ 52 min", same rounding as `PlanCard`) or "In progress". Styled like `PlanCard`.
- **Why:** mirrors the home card so the app reads consistently.

## Risks / Trade-offs

- [UTC day attribution] → `started_at` is UTC, so a session started shortly after local midnight in a positive UTC offset lands on the previous day, both in the highlighted days and on the day screen. Accepted here (service-level, rare for workouts); fixing it means storing or querying local dates in the service and belongs in its own change.
- [Today ring vs highlight] → both can apply to the same circle; the ring stays visible on the filled circle via a contrasting border.
- [Session detail is a placeholder] → navigation lands on the stub until its change ships; routes and ids are already correct.
- [Overlapping uncommitted work] → only additive edits to `(tabs)/_layout.tsx`; do not revert other changes.

## Migration Plan

1. Add the progress stack layout and hide the tab header for Progress.
2. Add the three components.
3. Replace the calendar and day screens.
4. Verify with `npx tsc --noEmit`, `npx expo lint`, and a manual pass. Rollback: revert the files; no data changes.
