# Proposal

## Why

The calendar and day screens (change `implement-progress-calendar`) lead to the session detail screen, which is still a placeholder. Without it a recorded session can't be reviewed, corrected, or compared with earlier ones, so the Progress tab ends in a dead end. The services it needs (`getSessionReplay`, `getExerciseHistory`, `updateSet`, `setFeedback`) already exist.

## What Changes

- **Session detail screen (`progress/session/[sessionId]`, R-SESS-1..3 in `guidelines/SPEC-LLM.md` §8.8):** replaces the placeholder with a screen that has a **top tab bar** with two views, **Replay** and **Graphs**; Replay is selected on open. The screen shows the workout title and session date above the tabs, and "Session not found" for an unknown id.
- **Replay view:** the session's exercises in plan order, view-style cards (as on the plan view screen), each with the recorded reps and weight per set (an unrecorded weight shows as "—") and the recorded feedback. An **Edit** button turns the view into a form: per-set reps (−/+) and weight (numeric field) and per-exercise feedback become editable; **Save** writes the changes and returns to the read-only view, **Cancel** discards them.
- **Graphs view:** one SVG line graph per exercise of the session, in plan order, inside a vertically scrollable list. Each graph plots the exercise's history across the whole plan chain; segments belonging to the session's own plan version are drawn as a **solid line**, the rest of the chain as a **dotted line**. An exercise without history shows "No recorded weights yet".
- **New dependency:** `react-native-svg` (installed with `npx expo install`) for drawing the graphs.
- `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md`: mark the session detail screen as built and record the graph design decisions (R-SESS-3 leaves axes, scaling and metric open).
- No service, DB, or schema changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `progress-and-navigation`: adds the session detail requirements (tabs, replay, editing, graphs).
- `app-foundation`: "App boots and navigates" is modified so the session detail screen is a working screen.

## Impact

- Affected code: `src/app/progress/session/[sessionId].tsx` (placeholder replaced); `src/app/_layout.tsx` (title of the session route); new components in `src/components/` (top tab bar, replay exercise card, progress graph); `package.json` / lockfile (`react-native-svg`).
- Overlap: `implement-progress-calendar` (7/8 tasks done) also modifies "App boots and navigates"; this change's delta restates that requirement with the session detail screen added and must be applied after it, keeping its working-screen list.
- Needs a new dev build: `react-native-svg` has native code, so Expo Go is only sufficient if its bundled version matches the SDK-resolved one.
