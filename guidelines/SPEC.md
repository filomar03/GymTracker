# GymTracker — Development Specification

> A companion document to the OpenSpec change `specify-gymtracker`
> (`openspec/changes/specify-gymtracker/`). The OpenSpec delta specs are the
> normative source of truth — this document exists to be read and checked by
> humans (and as context for agents). If they ever disagree, the OpenSpec
> specs win and this document must be updated.

---

## 1. Overview

GymTracker is a **completely offline** gym-tracking app. It has no accounts,
no network access, and no sync — every byte of data lives on the device in a
local SQLite database.

Its focus is:

- **Organizing and evolving workout plans.** Plans are versioned: editing a
  plan keeps the old version around (archived) and creates a new active
  version, so the history of a plan's evolution is never lost.
- **Tracking workouts.** A session records what was actually done: reps,
  weights, rest, and free-text feedback per exercise.
- **Quality-of-life features:**
  - _Estimated workout duration_ on each plan card (average of its past
    sessions).
  - _MRU ordering_ of plan cards (most recently trained first).
  - _Progression graphs_ per exercise across the plan's whole history.
  - _Smart tracking UX:_ weight sliders pre-seeded from history, sequential
    rest timers, feedback carried over from the last session.

What it is **not**:

- No server, no login, no export/import (out of scope for now).
- No live metrics (heart rate, calories, ...).
- No shared/multi-user state.

---

## 2. Tech Stack & Constraints

| Layer     | Choice        |
| --------- | ------------- |
| Language  | TypeScript    |
| UI        | React Native  |
| Framework | Expo (SDK 57) |
| Routing   | expo-router   |
| Storage   | expo-sqlite   |

Constraints that follow from the stack:

- **Local only.** SQLite is the single source of truth; there is no remote
  API.
- **Screens are React components** routed by expo-router; all data access
  happens through a service layer (section 5), never directly from a screen.

---

## 3. Domain Model

### 3.1 Schema

```
WorkoutPlan        id, title, parent_id (unique, self-ref), hidden
Exercise           id, name, tips
WorkoutExercise    id, exercise_id, workout_id, position, sets, reps, rest_secs
                   (workout_id, position) unique
Session            id, workout_id, started_at, ended_at
SessionExercise    id, session_id, wk_ex_id, feedback
SessionSet         id, sess_ex_id, set_idx, reps, weight
```

- `WorkoutPlan.parent_id` is a **unique** self-reference: each plan has at
  most one parent and at most one child.
- `Session.workout_id` points at a _specific version_ of a plan (any version,
  not just the active one).
- `SessionExercise.wk_ex_id` points at the exact `WorkoutExercise` row the
  set belongs to.
- Dates are stored as text (`started_at`, `ended_at`).

### 3.2 Version chain

```
WorkoutPlan chain (parent_id links):

  P1 ─────────> P2 ─────────> P3
  hidden        hidden        active (hidden = false)
  root         "clone"        tail

  - P1 is the root (parent_id NULL).
  - P3 is the tail and the only ACTIVE plan of the chain.
  - "Modify" = create a clone as the new tail, hide the old tail.
  - Sessions can live on any version (whoever was active when they were
    tracked).
  - Exercise identity is STABLE across the chain: clones reuse the same
    Exercise rows (same exercise_id); each version has its own WorkoutExercise
    rows, but rows for the same exercise share exercise_id.
```

### 3.3 Invariants

The single rule that keeps the chain consistent:

> **I1 — A plan may not be hidden while it has neither a tracked session nor
> a child.**

Every hidden plan keeps at least one session, or has a child in the chain.
A plan that is hidden, session-less, and child-less is inconsistent and must
not exist in the database — it is hard-deleted instead.

### 3.4 Lifecycle

```
create ──> active tail (hidden = false, parent_id NULL)

modify  ──> clone created as new tail (reuses exercise_id's),
           old tail hidden.   [chain grows by one]

track  ──> a Session row is created for the active tail
           (started_at set, ended_at NULL until completed).
           The session stays attached to that version forever.

delete ──> ONE user action, decided by the service, PER WORKOUT. Only the
           active tail can be deleted; a non-tail member is never deleted
           directly (it is already hidden, and it is removed only if
           propagation reaches it).
           - tail has NO sessions ──> HARD-DELETE the tail (plan + its
             WorkoutExercise rows)
           - tail has sessions  ──> HIDE the tail (soft delete); it is
             archived, readable only through its sessions.

hard delete propagation (a CONSEQUENCE of I1, not a separate rule):
           after the tail is removed, any ancestor that is now hidden with
           no child and no sessions would violate I1, so it is hard-deleted
           in turn; this walks up the chain until the first ancestor that
           has a session.

reactivate ─> (only from the view screen of a child)
           clone the archived plan as a child of the chain's CURRENT tail;
           the clone becomes the new active tail. The archived plan stays
           hidden.
```

Delete flow in one picture:

```
user taps delete (tail only)
       |
       +-- tail has no sessions? ─yes--> hard-delete the tail
       |                                  (I1 then forces hard-deletion of
       |                                  session-less ancestors, upward,
       |                                  until one has a session)
       |
       +-- tail has sessions? ─────────yes--> hide the tail (soft)
                                                archived; session-less
                                                ancestors above it are
                                                already consistent and stay
```

---

## 4. Services

The services are the only place that touches the database or enforces rules.
Two services:

### 4.1 WorkoutService (plan domain)

| Operation                 | What it does                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create`                  | New chain root: active, `parent_id` NULL.                                                                                                                                                                        |
| `modify`                  | Exercise list changed → clone the active tail, hide the original. Title-only change → update in place, no clone.                                                                                                 |
| `delete(plan)`            | **Decides soft vs hard, per workout.** Only the tail can be deleted. Tail has no sessions → hard-delete it; I1 then propagates hard-deletion upward through session-less ancestors. Tail has sessions → hide it. |
| `deferred hard delete`    | Runs whenever an operation makes a hidden plan deletable under I1 (e.g. its last session is removed).                                                                                                            |
| `reactivate(P)`           | Clone P as a child of P's chain's current tail; clone becomes active.                                                                                                                                            |
| `activePlans()`           | All active plans (one per chain), MRU-ordered.                                                                                                                                                                   |
| `estimatedDuration(plan)` | Average of `ended_at − started_at` over the plan's completed sessions; `null` if none.                                                                                                                           |

### 4.2 TrackingService (sessions & history)

| Operation                                      | What it does                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `startSession(plan)`                           | Create Session (`started_at` now, `ended_at` NULL). Refused if one is already in progress.                         |
| `recordSet(...)` / `editSet(...)`              | Write reps/weight into the session's sets.                                                                         |
| `deleteSession(...)`                           | Remove a session; if it was the last session that kept a hidden plan alive under I1, trigger deferred hard delete. |
| `sessionInProgress()`                          | The single in-progress session, if any.                                                                            |
| `exerciseHistory(plan, exercise_id)`           | All recorded sets of that exercise across the **whole plan chain** (matching by `exercise_id`).                    |
| `lastWeightForSet(plan, exercise_id, set_idx)` | The most recent recorded weight for that exact set index in the chain (used to seed the slider).                   |
| `lastFeedbackForExercise(plan, exercise_id)`   | Feedback from the most recent previous session of the chain (used to prefill).                                     |
| `estimatedDuration(plan)`                      | Same as WorkoutService (shared helper).                                                                            |

---

## 5. Data Structures (view models)

Screen-ready TypeScript shapes the services return. Views render these
directly; no further mapping. (Exact field lists are a design-time detail,
listed here as the required inventory.)

| Struct                  | Used by                         | Contains                                                                                           |
| ----------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `PlanCard`              | home screen                     | `id`, `title`, `estimatedDurationSeconds?`                                                         |
| `PlanDetail`            | view / edit screens             | `id`, `title`, `parent?` (id + title), `exercises: ExerciseBlock[]`, `canReactivateParent?`        |
| `ExerciseBlock`         | view / edit / tracking / replay | `name`, `tips?`, `sets`, `reps`, `restSecs`                                                        |
| `TrackingState`         | tracking screen                 | plan + per-set: `reps`, `weight`, `hasHistory`, `sliderMin`, `sliderMax`, `timerState`, `feedback` |
| `SessionSummary`        | day screen                      | `id`, `workoutTitle`, `startedAt`, `durationSeconds?`                                              |
| `SessionReplay`         | session screen tab 1            | plan title + per exercise: recorded sets (reps, weight), feedback                                  |
| `ExerciseProgressPoint` | session screen tab 2            | one recorded set/date per point, per exercise                                                      |
| `InProgressSession?`    | startup / card-tap guard        | the single in-progress session id, if any                                                          |

---

## 6. Screens & Navigation

Route map (source of truth: `screen_map`):

```
app/
├── (tabs)/
│   ├── workouts/
│   │   ├── _layout.tsx
│   │   └── index.tsx          <- HOME
│   ├── progress/
│   │   ├── _layout.tsx
│   │   ├── index.tsx          <- PROGRESS (calendar)
│   │   └── day/
│   │       └── [date].tsx
│   └── _layout.tsx            <- navbar: Workouts | Progress
├── workouts/
│   ├── create.tsx
│   ├── view/[programId].tsx
│   ├── edit/[programId].tsx
│   └── tracking/[programId].tsx
├── progress/
│   └── session/
│       └── [sessionId].tsx
├── _layout.tsx
└── index.tsx                  <- root redirect into (tabs)
```

### 6.1 Home — `(tabs)/workouts/index`

- Two entries (Workouts, Progress) are shown in a **navbar**, not a tab bar.
- All **active** plans as **cards**, sorted MRU (`last started_at DESC, id ASC`;
  never-tracked plans last, by `id ASC`). Typically ~4 active cards — that is
  a description of typical use, **not** a limit.
- Each card shows: plan **title** and **estimated duration**.
- **Create** button → `workouts/create`.
- **Tap card** → start tracking that plan
  (if an in-progress session exists: popup _resume / complete / discard_).
- **Hold card** → context menu: **View / Edit / Delete** → corresponding
  screens or the delete action.

### 6.2 Create — `workouts/create`

- New plan (new chain root): title + exercise list (name, tips, sets, reps,
  rest). **Exercises are reorderable by dragging.** Saved plan is active and
  appears on home.

### 6.3 View — `workouts/view/[programId]`

- Title, **link under the title to the parent** (when the plan has one — this
  works even when the parent is archived).
- One **exercise block** per exercise, in order: name, tips, sets, reps, rest.
- When the parent is hidden (archived): a **reactivate** control is available.
  Reactivating clones the parent as a child of the chain's current tail (the
  clone becomes the new active tail).

### 6.4 Edit — `workouts/edit/[programId]`

- Same layout as view, everything editable. **Exercises are reorderable by
  dragging.**
- Saving = **modify-as-clone** when the exercise list (members or order)
  changes: a clone becomes the active tail, the original is hidden.
- **Title-only changes are saved in place** — no clone.

### 6.5 Tracking — `workouts/tracking/[programId]`

- Non-editable exercise blocks; per **set**:
  - exercise **tips** text;
  - **reps** label starting at the plan's target reps, with +/− buttons;
  - **weight**: slider seeded to the last weight used for _that set index_ of
    _that exercise_ in the chain, range = seeded value ± 50%. If no history
    exists → **text input** instead; the entered value then behaves as if it
    had been pulled from history.
- Per **set**, a **rest timer** (no timer after the last set of an exercise):
  - starts only when the previous set's timer is fully consumed
    (sequential, or it won't start);
  - visually fills/exhausts its bar; **buzz + sound** at the end;
  - a consumed timer **cannot be restarted**.
- Per **exercise**, a **feedback** field:
  - prefilled with the last session's feedback for that exercise in the chain
    (nullable);
  - clear button; unmodified value is persisted as-is.
- **Complete** button at the bottom:
  - checks that all rest timers are consumed and all sets have recorded
    reps + weight;
  - if not, asks for confirmation before finishing;
  - on completion: `ended_at` set.

### 6.6 Progress — `(tabs)/progress/index`

- **Datepicker**, defaulting to today.
- **Month calendar** as a grid of day circles; days with ≥ 1 session are
  **highlighted and clickable** → `day/[date]`.

### 6.7 Day — `(tabs)/progress/day/[date]`

- Exactly **one** session that day → **auto-open** its session screen.
- **Two or more** → list of cards: workout title, start time, duration;
  tap → the matching session screen.

### 6.8 Session detail — `progress/session/[sessionId]`

Two tabs:

- **Tab 1 — Replay:** the session's exercises in order, view-style, showing
  what was **actually recorded**: per-set reps and weights, feedback. An
  **Edit button** makes the recorded fields (set reps, set weight, feedback)
  editable; saving updates the session's recorded data.
- **Tab 2 — Graphs:** one graph per exercise in the session, drawn from all
  recorded sessions of that exercise in the plan's chain, rendered with an
  SVG module in a list view whose **scroll events bubble up** so the list
  feels scrollable. **Solid line** for sessions of the session's own plan
  version; **dotted line** for sessions from the rest of the chain (the
  "family").

---

## 7. Global Rules & Edge Cases

1. **Single in-progress session.** At most one session may have `ended_at`
   NULL. A new session cannot start while one is in progress; the app
   surfaces the _resume / complete / discard_ choice **on app startup** and
   **on workout-card tap**.
2. **Day attribution.** A session belongs to the calendar day of its
   `started_at`.
3. **Rest timers:** sequential per exercise, none after the last set,
   non-restartable once consumed, audible alert at the end.
4. **Weight seeding:** by (exercise, set index) within the plan chain; no
   history → text input, which then behaves like history.
5. **Feedback prefill:** from the most recent previous session of the chain
   for that exercise; nullable; kept as-is when unmodified.
6. **Completion gate:** all timers consumed + all sets recorded, else
   explicit confirmation.
7. **Archived (hidden) plans are read-only** — reachable only through their
   sessions (progress screens) and through the parent link on a child's view
   screen, where they can be **reactivated** (clone appended to the current
   tail). A non-tail plan is never directly deletable in the UI.
8. **Deferred hard delete:** the service removes a hidden plan automatically
   once its last session is deleted (I1 then allows it); the UI never sees
   "hard vs soft". Hard deletion is per-workout and propagates only as a
   consequence of I1.
9. **Service/view contract:** screens call service methods that are trivial to
   invoke from a hook (simple call, ready-to-render result), and do no querying,
   sorting, or rule enforcement themselves. The service implementation may be
   non-trivial internally — it owns all data access, rule enforcement, and
   aggregation.

---

## 8. Open / Deferred Decisions

Items consciously left out of the normative specs, to settle in `design.md`
when the change is proposed:

- Root `app/index.tsx`: assumed to be a redirect into the tab layout.
- Session **edit/delete** exist at the TrackingService level (per the
  baseline) but have **no UI screen** in the current map; the deferred hard
  delete is the consumer.
- Exact TypeScript field lists of the view-model structs (section 5) —
  design-time detail.
- Graph rendering specifics (axes, scaling, which metric: weight / reps /
  estimated 1RM, ...) — design-time detail, except the line-style rule
  (solid = own plan version, dotted = rest of the chain), which is normative.
