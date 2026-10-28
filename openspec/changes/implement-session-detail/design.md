# Design

## Context

See proposal.md. Relevant current state:

- `getSessionReplay(sessionId)` returns `SessionReplay | null`: `planId`, `workoutTitle`, and per exercise in plan order `exerciseId`, `name`, `feedback`, `sets[]` (`setIdx`, `reps`, `weight`; weight 0 = not recorded). It carries no session date; the date is available from `getDaySessions` only, so the screen needs it another way (Decision 6).
- `getExerciseHistory(planId, exerciseId)` returns `ExerciseProgressPoint[]` (`planVersionId`, `date`, `setIdx`, `reps`, `weight`) for every recorded set (`weight > 0`) of the whole chain, oldest first. `planVersionId === replay.planId` marks the session's own version.
- `updateSet(sessionId, position, setIdx, {reps?, weight?})` and `setFeedback(sessionId, position, text|null)` use the 1-based plan position, which equals the exercise's index in `replay.exercises` plus 1. They validate and throw `Error` (R-LAYER-2). Both are synchronous.
- `progress/session/[sessionId]` is a root-stack route (outside the tabs, so the tab bar is hidden) registered with no title in `src/app/_layout.tsx`.
- No SVG library is installed (`react-native-svg` is absent), and no top-tabs/pager library either. Components are presentational, state lives in screens, using `ThemedView`/`ThemedText`/`Spacing`/`useTheme`, rounded-12 `backgroundElement` cards and the `#3c87f7` accent. `ExerciseBlock` is the view-style card of the plan view screen; `TrackingSetRow` is the tracking input row.

## Goals / Non-Goals

**Goals:**
- Working Replay and Graphs views behind a top tab bar, using existing services only.
- Edit mode that reuses existing write functions and respects R-SES-RECORD.

**Non-Goals:**
- No swipe between tabs, no pinch/zoom or touch inspection on graphs.
- No session delete UI (a documented open item in the spec).
- No service changes.
- No slider-based weight editing; the replay edit uses plain numeric fields.

## Decisions

### 1. Top tab bar: custom component, not a navigator
- **Choice:** `src/components/top-tab-bar.tsx`, props `{ tabs: {key,label}[], selected, onSelect }`: a row of equal-width pressables with an accent underline on the selected one (`accessibilityRole="tab"`, `selected` state). The screen holds `tab: "replay" | "graphs"` state and renders one view.
- **Why:** two fixed views need no navigation state or URL. Alternative: `@react-navigation/material-top-tabs` + `react-native-pager-view` via expo-router `withLayoutContext` — rejected: two more native dependencies and nested navigator for a feature whose tabs have no routes of their own. Swiping is lost; accepted.

### 2. Screen structure and data
- **Choice:** the screen loads `getSessionReplay` once on focus into state (`undefined` loading / `null` not found), shows header (workout title + date) and the tab bar, then either `ReplayView` or `GraphsView`, both defined in `src/components/` and given the replay as props. Exercises' history is loaded by the Graphs view when it first mounts (`useMemo` over `getExerciseHistory(replay.planId, exerciseId)` per exercise), so Replay-only visits pay nothing.
- **Why:** keeps the route file thin; the Graphs view recomputes after an edit because the replay prop changes.

### 3. Replay view is read-only by default, edit mode holds a draft
- **Choice:** read-only cards reuse the look of `ExerciseBlock` (name, then "Set n · N reps · W" lines, feedback in secondary text). Edit sets `draft` (copy of the exercises with reps/weight as strings, feedback as string); inputs edit the draft; **Save** validates the whole draft (reps integer ≥ 0, weight blank or number ≥ 0, comma accepted as decimal separator), then calls `updateSet` only for sets whose values changed and `setFeedback` only for changed feedback, reloads the replay and leaves edit mode; **Cancel** drops the draft. Validation failures and service errors go to `Alert.alert` and keep edit mode.
- **Why:** R-SES-RECORD allows any number of writes, but a draft with explicit Save/Cancel (R-SESS-2: "saving writes them") avoids half-applied edits. A blank weight means "not recorded" and is not written (weight 0 is "not recorded"; a previously recorded weight cannot be un-recorded by blanking, and a blank on a recorded set is treated as unchanged). Alternative: write-on-change like tracking — rejected, the spec says saving writes.

### 4. Graph metric and layout
- **Choice:** one graph per exercise: x = sessions in chronological order (equally spaced, not time-scaled; first and last date labelled), y = the **heaviest recorded weight of that session** for the exercise, scaled to the data range with 3 labelled ticks and a small padding. Points are grouped per session from the history list (key: `date`+`planVersionId`). A segment between consecutive points is solid when both points belong to the session's own version (`planVersionId === replay.planId`), otherwise dotted (`strokeDasharray`). The session being viewed is highlighted with a larger filled point. A single point renders as a dot. Width comes from `onLayout`, height is fixed (~180).
- **Why:** R-SESS-3 leaves metric to us; top-set weight is the simplest honest signal of progress across plan versions whose set counts differ. Equal spacing keeps closely-dated sessions readable. Alternative: one line per set index — rejected, versions change set counts and the result is cluttered on a phone.

### 5. SVG dependency and scroll bubbling
- **Choice:** `npx expo install react-native-svg`; graph drawn with `Svg`, `Polyline`/`Line`, `Circle`, `SvgText`. The list is a vertical `ScrollView` (or `FlatList`); the `Svg` has no gesture handlers, so touches fall through and vertical scroll "bubbles" to the list (R-SESS-3).
- **Why:** the spec calls for SVG graphs; it is the Expo-supported SVG library and avoids a charting package. Alternative: a chart library (victory-native, needs skia) — rejected, heavy for one line chart.

### 6. Session date
- **Choice:** `getSessionReplay` has no date field, so the calendar and day screens, which already know `startedAt`, pass it as an optional search param (`?startedAt=…`) on `/progress/session/[sessionId]`; when absent the header shows only the workout title.
- **Why:** avoids touching the service layer; the date is cosmetic. Alternative: add `startedAt` to `SessionReplay` — cleaner, but a service/type change outside this change's scope; recorded as a future cleanup. The two navigating screens must append the param.

### 7. Route title
- **Choice:** register the route in `src/app/_layout.tsx` with `title: "Session"`.
- **Why:** consistent with other stack titles; the workout title is in the screen header.

## Risks / Trade-offs

- [`react-native-svg` needs a native rebuild] → install via `expo install`, state it in the task; verify on a dev build.
- [`startedAt` via route param is optional and can be missing on deep links] → header degrades to the title only.
- [Blank weight cannot clear a recorded weight] → documented limitation; the service rejects no such write and the spec only requires editing values.
- [Overlap with `implement-progress-calendar`, which is touching the calendar/day navigation call sites and "App boots and navigates"] → apply this change after it is archived; the delta restates the full requirement.
- [Edit mode and graphs share the replay state] → Graphs recompute from the reloaded replay, so edited weights show immediately.
- [Zero weights, units and a two-line graph were requested after this design] → moved to the follow-up change `zero-weight-slider-and-avg-max-graph`, which modifies this change's requirements and is archived after it.
