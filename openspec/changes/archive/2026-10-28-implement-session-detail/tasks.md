# Tasks

## 1. Dependency and navigation plumbing

- [x] 1.1 Run `npx expo install react-native-svg`. Verify: `package.json` lists the SDK-resolved version and `npx tsc --noEmit` passes with an `import Svg from "react-native-svg"` in a scratch file (removed afterwards).
- [x] 1.2 In `src/app/_layout.tsx` give `progress/session/[sessionId]` the title "Session"; in `src/app/(tabs)/progress/index.tsx` and `day/[date].tsx` append `?startedAt=<ISO>` when pushing/replacing to the session route (the calendar's single-session shortcut passes the session's `startedAt`). Verify: `npx tsc --noEmit` passes and the placeholder screen opened from a day shows the "Session" title.

## 2. Components

- [x] 2.1 Add `src/components/top-tab-bar.tsx` (props `tabs`, `selected`, `onSelect`): equal-width tab buttons with an accent underline on the selected one, `accessibilityRole="tab"` and `accessibilityState.selected`. Verify: `npx tsc --noEmit` passes; no service imports.
- [x] 2.2 Add `src/components/replay-view.tsx` (props `replay`, `onSave(changes)`): read-only exercise cards (name, "Set n · N reps · W" lines with "—" for weight 0, feedback when present) and the Edit / Save / Cancel flow with a string draft, reps −/+ steppers, numeric weight fields and a feedback `TextInput`; validation (reps integer ≥ 0, weight ≥ 0, comma decimals) blocks Save with an `Alert`; `onSave` receives only the changed sets and feedbacks. Verify: `npx tsc --noEmit` passes; no service imports; cancelling restores the original values.
- [x] 2.3 Add `src/components/progress-graph.tsx` (props `points: {date, weight, own}[]` already aggregated per session, `currentIndex`): `onLayout` width, y-axis with 3 ticks, first/last date labels, solid segments between two own points and dotted otherwise, a highlighted point for the viewed session, a single point as a dot. Verify: `npx tsc --noEmit` passes; no service imports; touches are not captured (no gesture handlers).
- [x] 2.4 Add `src/components/graphs-view.tsx` (props `replay`): vertical `ScrollView`, one titled card per exercise with `getExerciseHistory` aggregated to the heaviest weight per session, "No recorded weights yet" when empty. Verify: `npx tsc --noEmit` passes; the aggregation helper keeps one point per session and tags `own` by `planVersionId === replay.planId`.

## 3. Screen

- [x] 3.1 Replace `src/app/progress/session/[sessionId].tsx`: load `getSessionReplay` on focus, "Session not found" for `null`, header (workout title, localized date from `startedAt` when given), `TopTabBar` (Replay default | Graphs), render `ReplayView` / `GraphsView`; Save applies changes with `updateSet(sessionId, index + 1, setIdx, {reps, weight})` and `setFeedback(sessionId, index + 1, text|null)` then reloads; service errors via `Alert.alert`. Verify: `npx tsc --noEmit` and `npx expo lint` pass.

## 4. Specs

- [x] 4.1 In `guidelines/SPEC-LLM.md` mark §8.8 `[built]` and record the graph decisions (metric: heaviest weight per session; equal spacing; solid only between two own-version points); mirror in `guidelines/SPEC.md`. Verify: both files agree and `grep -n "not built" guidelines/SPEC-LLM.md` no longer lists §8.8.

## 5. Integration checks

- [x] 5.1 Run `npx tsc --noEmit`, `npx expo lint` and `openspec validate implement-session-detail`. Verify: all pass.
- [x] 5.2 Manual pass on a dev build (rebuilt for `react-native-svg`): open a session from a one-session day and from the day screen; switch tabs; edit reps, weight and feedback, save, reopen; cancel an edit; enter an invalid weight; view graphs for a plan with several versions (solid vs dotted, scroll over a graph) and an exercise without history; check dark mode and a session of an archived plan.

