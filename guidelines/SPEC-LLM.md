# GymTracker — Normative Specification (LLM edition)

## 0. How to use this document

- This file is the **normative source of truth** for GymTracker's product
  behaviour. It replaces the former OpenSpec change `specify-gymtracker`.
- `guidelines/SPEC.md` is the human-oriented rendering of the same content.
  `openspec/specs/**` holds the capability specs of implemented, archived
  changes. **On any conflict, this file wins**; fix the other document.
- A change that alters product behaviour SHALL update this file and
  `SPEC.md` in the same change.
- Keywords: MUST / MUST NOT / SHOULD / MAY as in RFC 2119. Rule ids
  (`R-…`) are stable; cite them in proposals, designs and tasks.
- Status tags: **[built]** implemented and verified; **[not built]** specified
  but the route is still a placeholder.
- UI strings in `"quotes"` are exact. Where no string is given, wording is free.

## 1. Product scope

- R-SCOPE-1: Fully offline. No server, accounts, network access, sync,
  export/import, live metrics, or multi-user state.
- R-SCOPE-2: All data lives in one local SQLite database opened with
  `expo-sqlite`, created and migrated automatically on first use.
- Purpose: organise versioned workout plans and track sessions (reps, weight,
  rest, per-exercise feedback), with MRU ordering, estimated duration,
  history-seeded weights, and cross-version progress graphs.

## 2. Stack

| Concern | Choice |
| --- | --- |
| Language | TypeScript |
| Framework | Expo SDK 58, React Native |
| Routing | expo-router (routes in `src/app/`) |
| Storage | expo-sqlite (synchronous API) |
| Animation / gestures | react-native-reanimated, react-native-gesture-handler |
| Weight slider | `@react-native-community/slider` |
| Icons | expo-symbols (`SymbolView`) |
| Volume-down capture | local Expo module `modules/volume-key` (Android only) |
| Native config | `app.json` + config plugins only (CNG; never edit `ios/` `android/`); Android permission `VIBRATE` |

## 3. Data model

### 3.1 Schema

```
WorkoutPlan      id, title, parent_id (UNIQUE, self-ref, nullable), hidden (0|1)
Exercise         id, name, tips (nullable)
WorkoutExercise  id, exercise_id, workout_id, position, sets, reps, rest_secs
                 UNIQUE (workout_id, position)
Session          id, workout_id, started_at, ended_at (nullable)
SessionExercise  id, session_id, wk_ex_id, feedback (nullable)
SessionSet       id, sess_ex_id, set_idx (1-based), reps, weight
```

- Timestamps (`started_at`, `ended_at`) are stored as UTC ISO-8601 text from
  `new Date().toISOString()` and nothing else (fixed width, so comparing the
  text compares the instants). Every date or day the user sees or that a
  rule computes uses the device's current local timezone (R-SES-DAY).
- `SessionSet.weight` always holds a weight (finite ≥ 0), set when the
  session starts (R-SES-START); 0 is a recorded weight like any other and
  there is no "not recorded" value. Weights are stored rounded to 3 decimals.
  No migration: 0s written by older builds read as 0 kg.
- `Session.workout_id` references the exact plan version tracked.
  `SessionExercise.wk_ex_id` references the exact `WorkoutExercise` row.

### 3.2 Terms

- **Chain**: the plans linked by `parent_id`. **Root**: `parent_id` NULL.
  **Tail**: the plan with no child.
- **Active**: `hidden = 0`. **Archived**: `hidden = 1`.
- **Completed session**: `ended_at` not NULL. **In-progress session**:
  `ended_at` NULL.
- **Exercise identity**: `exercise_id`. Shared by every version of a chain
  that contains the exercise.

### 3.3 Invariants

- R-INV-1: Two plans MUST NOT share a `parent_id` (at most one child each).
- R-INV-2: Each chain has at most one active plan, and it is the tail.
- R-INV-3 (I1): A plan MUST NOT be hidden while it has neither a tracked
  session nor a child. Such a plan is hard-deleted instead.
- R-INV-4: At most one session in the database has `ended_at` NULL.

## 4. Plan rules

- R-PLAN-CREATE: Creating a plan inserts a new chain root (`parent_id` NULL,
  active) with its exercises in the given order.
- R-PLAN-VALIDATE: Create and modify MUST reject, persisting nothing:
  blank title; blank exercise name; sets or reps not a positive integer; rest
  negative or not an integer; empty exercise list. Title and names are trimmed.
- R-PLAN-MODIFY: Only the active tail can be modified.
  - Exercise list changed (members, order, or any exercise's sets, reps or
    rest) → **modify-as-clone**: insert a clone with `parent_id` = original,
    active; hide the original. Past sessions stay on the original.
  - Only the title changed → update in place; same id; no clone.
  - Only tips changed → update the shared `Exercise` rows in place; no clone.
  - Exercises keep their `exercise_id` across versions, matched by name.
- R-PLAN-DELETE: One user action; the UI never shows soft vs hard. Only the
  active tail can be deleted.
  - Tail has no sessions → hard-delete it (plan + `WorkoutExercise` rows),
    then propagate R-PLAN-DEFERRED upward.
  - Tail has sessions → hide it (archive). Nothing else changes.
- R-PLAN-DEFERRED: Whenever a plan may now violate I1 (after a hard delete of
  its child, or after one of its sessions is deleted), hard-delete it and
  repeat on its parent; stop at the first plan that is active, has a session,
  or has a child.
- R-PLAN-REACTIVATE: An archived plan P can be reactivated.
  - P has no child (P is the tail; archived by R-PLAN-DELETE) → un-hide P in
    place; no clone, nothing else changes (P keeps its id and sessions).
  - P has a child → clone P as the new child of the current tail T of P's
    chain; the clone is active; T is hidden (T then satisfies I1 through its
    child); P stays hidden.
- R-PLAN-MRU: Active plans are ordered by the `started_at` of their latest
  **completed** session, descending, ties by `id` ascending; plans with no
  completed session come last, by `id` ascending. Computed per plan version
  (a fresh clone has no sessions).
- R-PLAN-ESTIMATE: Estimated duration of a plan version = average of
  `ended_at − started_at` over its completed sessions; none when it has none.
  In-progress sessions never count.

## 5. Session rules

- R-SES-START: Starting a session is allowed only for an active plan and only
  when no session is in progress (R-INV-4). It inserts, in one transaction: a
  `Session` (`started_at` now, `ended_at` NULL); one `SessionExercise` per
  plan exercise in position order, `feedback` prefilled per R-SES-FEEDBACK;
  one `SessionSet` per set (`set_idx` 1..n) with the target reps and the
  set's seed (R-SES-SEED) as its weight, or 0 when it has none.
- R-SES-DAY: A session belongs to the local calendar day (device's current
  timezone) of its `started_at`, never to the UTC date in the stored text.
  E.g. 00:30 on 29 Oct 2026 in UTC+1 is stored as
  `2026-10-28T23:30:00.000Z` and belongs to 29 Oct.
- R-SES-SEED: The weight seed of set k of exercise E is the weight of set k of
  E in the most recent **completed** session of the chain that has that set
  (0 included). No such set → no seed.
- R-SES-FEEDBACK: The feedback prefill of exercise E is the feedback of E in
  the chain's most recent **completed** session containing E, even when that
  value is NULL (a cleared feedback stays cleared).
- R-SES-RECORD: Reps (integer ≥ 0) and weight (finite ≥ 0, 0 included,
  stored rounded to 3 decimals) can be written to any set of an in-progress or completed
  session, any number of times.
  Feedback can be written likewise; empty or whitespace-only text is stored
  as NULL.
- R-SES-COMPLETE: Completing sets `ended_at` to now. Completing a completed
  session keeps its original `ended_at`.
- R-SES-DELETE: Deleting a session removes it with its exercises and sets,
  then runs R-PLAN-DEFERRED on its plan. Discarding the in-progress session
  is a delete.
- R-SES-HISTORY: The history of exercise E for plan P contains every set of
  E (0 weights included) in the **completed** sessions of every version of
  P's chain (an in-progress session contributes nothing until completed),
  oldest first, each
  point tagged with its plan version; other chains are excluded even when an
  exercise name matches.

## 6. Layering

- R-LAYER-1: Screens call service functions only: a simple synchronous call
  that returns a ready-to-render view model. Screens MUST NOT query the
  database, sort, or enforce domain rules.
- R-LAYER-2: Services own all data access, rule enforcement and aggregation.
  They throw `Error` on rule violations; screens show the message in an alert
  (R-NAV-4).
- R-LAYER-3: Screen-only state (timer status, slider seeds after typing,
  drafts) MAY live in the screen.

### 6.1 Service API (`src/services/`)

`workout.ts`

| Function | Behaviour |
| --- | --- |
| `createPlan(input) → id` | R-PLAN-CREATE, R-PLAN-VALIDATE |
| `modifyPlan(planId, input) → id` | R-PLAN-MODIFY; returns the clone id or `planId` |
| `deletePlan(planId)` | R-PLAN-DELETE |
| `runDeferredHardDelete(planId)` | R-PLAN-DEFERRED |
| `reactivatePlan(planId) → id` | R-PLAN-REACTIVATE; returns the active plan's id (the clone, or `planId` when un-hidden) |
| `getActivePlans() → PlanCard[]` | R-PLAN-MRU order |
| `getEstimatedDuration(planId) → number \| null` | R-PLAN-ESTIMATE, seconds |
| `getPlanDetail(planId) → PlanDetail \| null` | any version, active or archived |

`tracking.ts`

| Function | Behaviour |
| --- | --- |
| `sessionInProgress() → InProgressSession \| null` | R-INV-4 |
| `startSession(planId) → id` | R-SES-START |
| `getTrackingState(planId) → TrackingState \| null` | null for a missing plan; overlays the in-progress session's values when it belongs to `planId` |
| `updateSet(sessionId, position, setIdx, {reps?, weight?})` | R-SES-RECORD; `position` 1-based plan order |
| `setFeedback(sessionId, position, text \| null)` | R-SES-RECORD |
| `completeSession(sessionId)` | R-SES-COMPLETE |
| `deleteSession(sessionId)` | R-SES-DELETE |
| `lastWeightForSet(planId, exerciseId, setIdx)` | R-SES-SEED |
| `lastFeedbackForExercise(planId, exerciseId)` | R-SES-FEEDBACK |
| `getExerciseHistory(planId, exerciseId) → ExerciseProgressPoint[]` | R-SES-HISTORY |
| `getSessionDays(year, month) → string[]` | local days (R-SES-DAY) with ≥ 1 completed session |
| `getDaySessions(date) → SessionSummary[]` | completed sessions of a local day (R-SES-DAY) |
| `getSessionReplay(sessionId) → SessionReplay \| null` | recorded values |

`chain.ts` holds internal chain helpers; screens do not import it.

### 6.2 View models (`src/services/types.ts` is authoritative for fields)

| Type | Fields |
| --- | --- |
| `ExerciseBlock` | `name`, `tips?`, `sets`, `reps`, `restSecs` (also the element of `PlanInput.exercises`) |
| `PlanInput` | `title`, `exercises: ExerciseBlock[]` |
| `PlanCard` | `id`, `title`, `estimatedDurationSeconds?`, `lastTrackedAt?` (latest completed `started_at`) |
| `PlanDetail` | `id`, `title`, `parent: {id,title} \| null`, `exercises`, `archived`, `canReactivateParent`, `hasChild` |
| `TrackingState` | `plan {id,title}`, `exercises[]`: `name`, `tips?`, `feedback`, `sets[]`: `setIdx`, `targetReps`, `reps`, `weight`, `hasHistory`, `seed?`, `sliderMin`, `sliderMax`, `restSecs`, `isLast` |
| `SessionSummary` | `id`, `workoutTitle`, `startedAt`, `durationSeconds?` |
| `SessionReplay` | `planId`, `workoutTitle`, `exercises[]`: `exerciseId`, `name`, `feedback`, `sets[]`: `setIdx`, `reps`, `weight` |
| `ExerciseProgressPoint` | `planVersionId`, `date`, `setIdx`, `reps`, `weight` |
| `InProgressSession` | `id`, `planId`, `planTitle`, `startedAt` |

## 7. Navigation

- R-NAV-1: Routes follow `guidelines/screen_map` (under `src/app/`):
  `(tabs)/workouts/index`, `(tabs)/progress/index`,
  `(tabs)/progress/day/[date]`, `workouts/create`, `workouts/view/[planId]`,
  `workouts/edit/[planId]`, `workouts/tracking/[planId]`,
  `progress/session/[sessionId]`, root `index` (redirect into the tabs), plus
  the `_layout` files.
- R-NAV-2: Top level is a **bottom navigation bar** (expo-router `Tabs`) with
  two entries and icons: Workouts (dumbbell / `fitness_center`) and Progress
  (trend chart / `monitoring`). No other top-level entries.
- R-NAV-3: Stack screen titles: create `"New plan"`, edit `"Edit plan"`,
  view `"Plan"`, tracking `"Workout"`.
- R-NAV-4: Every alert, confirmation and context menu is an in-app themed
  dialog (`showDialog` in `src/components/dialog.tsx`, never `Alert.alert`):
  a rounded surface over a dimmed backdrop using the theme colors (light and
  dark), destructive buttons in red. Tapping outside the surface (or Android
  back) closes it with the same outcome as its cancel button, or no action
  when it has none; taps on the surface don't close it. A button that opens
  another dialog replaces the current one.

## 8. Screens

### 8.1 Home — `(tabs)/workouts/index` [built]

- R-HOME-1: App bar title `"Workout plans"` with a `"+"` action → create.
  Visible text inside the screen MUST NOT repeat the word "workout".
- R-HOME-2: One card per active plan in R-PLAN-MRU order. A card shows: the
  title; `"Last tracked <day> <short month>"` (year appended when not the
  current year) or `"Never tracked"`; `"≈ N min"` (N ≥ 1, rounded) or
  `"No duration estimate"`.
- R-HOME-3: An in-progress session MUST NOT change any card's position, date
  or estimate.
- R-HOME-4: No active plans → vertically centred empty state `"No plans yet."`
  with a create button.
- R-HOME-5: Tap a plan card → start a session for that plan and open
  tracking. If a session is in progress, show the in-progress choice
  (R-HOME-7) instead.
- R-HOME-6: Long-press a card → menu View / Edit / Delete. Delete asks for
  confirmation, then R-PLAN-DELETE; the card disappears.
- R-HOME-7: In-progress choice, shown on plan-card tap while a session is in
  progress and on Resume-card hold (R-HOME-8): Resume (open its tracking
  screen), Complete (R-SES-COMPLETE), Discard (asks `"Discard this
  session?"`, then R-SES-DELETE). It MUST NOT be shown automatically (on
  launch or focus).
- R-HOME-8: While a session is in progress, a compact `"Resume"` card is
  pinned directly above the tab bar, outside the scrolling plan list (also
  with the empty state) and separated from it by a divider. It is a single
  element shared by every screen inside the tabs: Workouts home, the
  Progress calendar (R-PROG-3) and nested tab screens (the Progress day
  screen, R-DAY-4, which a tab switch dismisses, R-DAY-5). Like the tab bar, it stays still while the tab content
  transitions on a tab switch. It is not shown on screens pushed over the
  tabs.
  It is a distinct card (accent stripe and label, single detail line), not
  a plan card, and an addition:
  it MUST NOT hide, replace, move or alter the tracked plan's card, which
  stays listed per R-HOME-2/R-HOME-3. It shows the plan title and `"Started today at <HH:MM>"` or
  `"Started <day> <short month>, <HH:MM>"` (year appended when not the
  current year). Tap → open its tracking screen; hold → R-HOME-7. Absent when
  no session is in progress; refreshed when the tabs regain focus and after
  Complete/Discard, on every tab screen at once.

### 8.2 Create — `workouts/create` [built]

- R-CREATE-1: Form: title; exercise rows with name, tips (optional), sets,
  reps, rest seconds; add and remove rows.
- R-CREATE-2: Rows are reorderable by dragging; the saved order is the
  displayed order.
- R-CREATE-3: Save → R-PLAN-CREATE; on a validation error show a message and
  persist nothing; on success return to home, where the card appears.

### 8.3 Edit — `workouts/edit/[planId]` [built]

- R-EDIT-1: The create form prefilled with the plan; same drag reorder and
  validation. Save → R-PLAN-MODIFY, then go back.
- R-EDIT-2: When the plan is missing or archived, show
  `"This plan can't be edited"` and no form. The UI offers no path to edit an
  archived plan; the guard covers direct links.

### 8.4 View — `workouts/view/[planId]` [built]

- R-VIEW-1: Read-only: title; when the plan has a parent, a link under the
  title to the parent's view (works for archived parents); one block per
  exercise in order with name, tips (when present), sets, reps, rest.
- R-VIEW-2: Any version, active or archived, is viewable. Missing plan →
  `"Plan not found"`.
- R-VIEW-3: Reactivate control is shown **only when the viewed plan itself is
  archived** (`PlanDetail.archived`) → R-PLAN-REACTIVATE. Active plans never
  show it, whatever their parent's state. Its confirmation states the
  outcome: no child (`PlanDetail.hasChild` false) → `"This version becomes
  the active version again."`; otherwise `"A copy of this version becomes the
  active version of the plan."`
- R-VIEW-4: Data refetches when the screen regains focus.
- R-VIEW-5: Every view screen (also "Plan not found") has an **X** close
  control at the right of the app bar. It pops every consecutive view
  screen on top of the stack (the chain walked through R-VIEW-1 parent
  links), and only those, back to the screen that opened the first view
  (home list, session detail, ...). With one view on top it acts like Back;
  when views fill the whole stack it falls back to Back. Back still pops one
  view; reactivation still returns one screen (R-VIEW-3).

### 8.5 Tracking — `workouts/tracking/[planId]` [built]

- R-TRK-1: Opens the in-progress session of `planId`; it never starts a
  session. No such session → `"No session in progress for this plan"`.
  Resuming shows the values already recorded.
- R-TRK-2: One card per exercise: name, tips once (when present), the sets,
  a feedback field.
- R-TRK-3 (reps): label starting at the stored reps (target reps on a new
  session) with − / + buttons; minimum 0; every change is recorded
  immediately.
- R-TRK-4 (weight slider): every set shows a slider with range
  seed × 0.5 … seed × 1.5 (0 … 100 for a seed of 0 and for a set without
  history, whose weight starts at 0), step 0.5, starting at the stored
  weight; the value is recorded when the slider is released.
- R-TRK-5 (cascade without history): the first weight change of set 1 of an
  exercise during a screen visit, by releasing its slider or typing per
  R-TRK-6, when set 1 has no history, records the value for set 1 and every
  set without history below it; those sets also take its slider range. Any
  other weight change (set 1 again, or another set) records only that set.
  Sets with history never receive a cascade. Leaving the screen and returning
  lets set 1 cascade again (the flag is screen state, R-LAYER-3).
- R-TRK-6 (typed weight): tapping the weight label turns it into a text
  field holding the current weight. A valid weight ≥ 0 (0 included) is
  recorded; inside the current range the range is kept, a weight outside it
  becomes the seed and the range re-centres on it per R-TRK-4 (cascading only
  when R-TRK-5 applies). Invalid input records nothing and keeps the old
  weight.
- R-TRK-7 (timer per set): every set, the last of each exercise included, has
  a rest timer of the exercise's `restSecs`. States: idle → running →
  ringing → done; idle → skipped.
- R-TRK-8 (order): a timer can be started (`"Rest"`) or skipped (`"Skip"`)
  only when it is idle, no timer is running or ringing, and every timer above
  it on the screen (earlier sets, earlier exercises) is done or skipped. A
  done or skipped timer can never restart.
- R-TRK-9 (display): a bar that fills left to right while running (empty when
  idle), the remaining `m:ss`; running shows `"Resting"`; ringing shows a red
  full bar and `"Stop"`; done / skipped show a full green bar with
  `"Done"` / `"Skipped"`.
- R-TRK-10 (set completion and saving): a set is completed when its timer
  reaches zero or is skipped; at that moment the displayed reps **and**
  weight are written (an untouched seed or 0 included). Sets stay editable before and after completion, and edits
  are written immediately (R-SES-RECORD).
- R-TRK-11 (alarm): reaching zero in the foreground rings: repeating
  vibration (`[0, 800, 400]`, looping), **no sound**. Ringing ends on
  `"Stop"`, volume-down (Android; the volume does not change), the app
  leaving the foreground (e.g. screen off), or leaving the screen. A timer
  that reached zero while the app or screen was away finishes as done
  without ringing.
- R-TRK-12 (timer persistence): timer state is screen state, cached in
  memory per session while the app process lives; it is lost when the app
  restarts (timers return to idle; recorded values are kept).
- R-TRK-13 (feedback): shows the session's feedback (prefilled at start);
  edits are recorded when editing ends and again on Complete (the field may
  still be focused); a clear button empties it and records NULL; an
  untouched prefill stays recorded as-is.
- R-TRK-14 (complete): a bottom Complete button. If any timer is neither done
  nor skipped, ask `"Complete workout?"` first, stating how many; cancelling
  changes nothing. Weights are not checked (every set holds one, 0 included). On completion → R-SES-COMPLETE and return
  home. Complete writes no set values itself.

### 8.6 Progress — `(tabs)/progress/index` [built]

- R-PROG-1: Date picker defaulting to today, and a month calendar of the
  selected month as a grid of day circles.
- R-PROG-2: Days with ≥ 1 **completed** session (R-SES-DAY) are highlighted
  and tappable → day screen. Other days are inert. A session in progress
  appears nowhere under Progress (calendar, day screen, session detail,
  graphs) until it is completed; the Resume card is the way back to it.
- R-PROG-3: While a session is in progress, the shared Resume card
  (R-HOME-8) is shown above the tab bar, below the calendar, with the same
  tap and hold behaviour; it stays in place when switching tabs. After
  Complete/Discard from its hold dialog, the card goes away and the
  highlighted days are refreshed (a completed session's day becomes
  highlighted).

### 8.7 Day — `(tabs)/progress/day/[date]` [built]

Only completed sessions count and are listed (R-PROG-2).

- R-DAY-1: Exactly one session that day → open its session screen directly.
- R-DAY-2: Two or more → one card each with workout title, start time and
  duration; tap → its session screen, which takes the day screen's place:
  Back from it returns to the Progress calendar.
- R-DAY-3: Long-press a card → confirm dialog → `deleteSession` (R-SES-DELETE);
  the list reloads in place (an empty day shows "No sessions on this day").
- R-DAY-4: While a session is in progress, the shared Resume card (R-HOME-8)
  is shown above the tab bar. After Complete/Discard from its hold dialog,
  the list reloads in place (completing adds the session to today's list).
- R-DAY-5: Whenever the day screen loses focus (a session opened, a tab
  switch, a screen opened over the tabs such as tracking from the Resume
  card) it is removed from the stack, so returning to Progress shows the
  calendar. The long-press delete keeps focus, so the screen stays (R-DAY-3).

### 8.8 Session detail — `progress/session/[sessionId]` [built]

Reachable only for completed sessions (R-PROG-2).

- R-SESS-1: Two tabs. Switch by tapping the tab bar or swiping
  horizontally on the content, except a swipe that starts in a graph's plot
  area (R-SESS-3); either way the pages slide. Both tabs stay mounted, so an
  unsaved Replay edit survives switching.
- R-SESS-2 (Replay): exercises in plan order, view-style, with the recorded
  reps and weight per set (`"<w> kg"`, up to 3 decimals, `"0 kg"` for 0) and,
  at the bottom of the card, the feedback (nothing when empty). An Edit
  button makes set reps, set weight (labelled kg) and feedback editable;
  saving writes them (R-SES-RECORD).
- R-SESS-3 (Graphs): one SVG graph per exercise of the session, from
  R-SES-HISTORY, inside a scrollable list whose scroll events bubble up.
  **Solid line** for points of the session's own plan version, **dotted
  line** for the rest of the chain. Every completed session of the exercise
  across the whole chain is plotted, including sessions newer than the opened
  one. The weight axis **starts at 0 kg**, which is the baseline; nothing is
  drawn below it. It tops out at the **smallest multiple of 5 kg strictly
  above** the heaviest plotted weight (53.75 → 55, 50 → 55, all zero → 5)
  and is labelled only at 0, half and top; **no guide line** besides the
  baseline. The **plot area** is the rectangle in which points can be
  plotted: from the weight labels to the right end of the baseline, from the
  top of the axis down to the baseline. **Only the opened session is drawn
  as dots**: its points are **bigger dots in their line's colour** on both
  lines (**no vertical line**), on every graph that has a point for it (none
  when it recorded no sets of that exercise); the legend has no entry for
  it. Other sessions get no dot, except the selected session's two dots
  while its tooltips are open, and a graph with a single session always
  draws its dots. A session's red point is drawn 3 px above its true
  position **only when** it is less than 3 px from the blue one, so both
  stay visible where they coincide; otherwise it is at its true position.
  **Tapping anywhere in the plot area** selects the session horizontally
  nearest to the tap (height and line ignored) and opens **both** its
  tooltips, with series ("Heaviest" / "Average") and exact weight in kg:
  heaviest right above its red point, average right below its blue point,
  each placed as for a lone dot. They are **stacked** instead ("Heaviest"
  above "Average", right above the red point or right below the blue one)
  when the points are less than 24 px apart or the separate boxes would
  overlap or cover the other dot. Tooltips are drawn entirely inside the
  plot area, switching side or pinning inside it when needed. **Tooltips
  are per graph**: each graph has at most one session's open, several graphs
  at once. A graph's close on tapping its plot area again nearest to the
  selected session, or its card outside the plot area (title, legend, axis
  labels); tapping its plot area nearest to another session moves them
  there. Tapping the list outside every card, or changing the switch, closes
  every graph's. While a graph has tooltips open, a **horizontal drag**
  starting in its plot area nearest to the selected session moves the
  selection with the finger (always the nearest session), and it stays where
  the drag ends; other horizontal drags in a plot area change nothing.
  Vertical drags still scroll the list; a horizontal swipe that starts in a
  plot area never switches tabs (R-SESS-1), one starting elsewhere
  (including a graph's axis labels) does. The metric is
  a design decision. Built: x = sessions, equally spaced, oldest first,
  first and last date labelled; y = weight from 0 to the axis top above, 3
  ticks (0, half, top) labelled in kg; an all-zero exercise still draws,
  with its lines on the baseline; two lines per graph, **blue** the average
  and **red** the heaviest weight of each session's sets (0 weights count),
  with a legend (blue "Average", red "Heaviest" only); on both lines
  a segment is solid only when both of its points belong to the session's
  own plan version; the viewed session's points are bigger (radius 6 vs
  3.5) in their line's colour. A drag activates after 10 px of horizontal
  travel, before the tab swipe (15 px). An
  exercise with no sets in the chain shows "No recorded weights
  yet". Above the list, one **"Include other versions"** switch applies to
  every graph; it is **on whenever the screen opens** (not remembered). Off,
  each graph plots only the sessions of the session's own plan version (all
  segments solid), with the axis and first/last dates computed from those
  sessions only, and an exercise with sets in the chain but none on this
  version shows "No recorded weights on this version". Changing the switch
  closes every graph's tooltips.
- R-SESS-4 (editing): in Edit mode, Save validates reps (integer ≥ 0) and
  weight (number ≥ 0) and writes only changed values; a blank or invalid
  value blocks saving with a message; Cancel discards the draft.
- R-SESS-5: The workout title is a link (accent colour) → the view screen of
  the session's own plan version (R-VIEW-*), active or archived; from there an
  archived version can be reactivated (R-VIEW-3). Back returns to the session.
- R-SESS-6 (delete): while Replay is read-only, a `"Delete"` text action in the
  destructive colour sits left of Edit (hidden in edit mode). Tap → confirm
  `"Delete this session?"` (`"<title>" and its recorded data will be
  removed."`, destructive `"Delete"`) → R-SES-DELETE → back to the Progress
  calendar (`router.dismissTo("/progress")`), also when opened from a day
  screen, which is popped too. Cancel changes nothing; a failed delete shows
  its error and stays.

## 9. Known limitations and open items

- Timer state does not survive an app restart (R-TRK-12).
- A set whose timer was running when the app was killed keeps only the values
  written by edits or seeded at start (reps default to target; weight is the
  seed, or 0).
- A forgotten weight on a set without history is saved as 0 and seeds 0 next
  time; the Complete prompt about unfinished timers (R-TRK-14) is the only
  safeguard.
- The service layer is synchronous; making DB operations async is a future
  item.
- Session delete has UI only via Discard, the day-screen long-press
  (R-DAY-3) and the session screen's Delete (R-SESS-6); deferred hard delete
  is its consumer.
- Backlog lives in `guidelines/fixme` and `guidelines/future releases`; those
  items are not normative until added here.
