# GymTracker — Development Specification

> The human-readable companion of `guidelines/SPEC-LLM.md`, which is the
> normative specification (rule ids such as `R-TRK-8` refer to it). This
> document exists to be read and checked by humans. If the two ever
> disagree, `SPEC-LLM.md` wins and this document must be updated.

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
  - _Estimated workout duration_ on each plan card (average of its completed
    sessions).
  - _Last tracked date_ on each plan card.
  - _MRU ordering_ of plan cards (most recently trained first).
  - _Progression graphs_ per exercise across the plan's whole history.
  - _Smart tracking UX:_ weight sliders pre-seeded from history, rest timers
    that run in order and vibrate until stopped, feedback carried over from
    the last session.

What it is **not**:

- No server, no login, no export/import (out of scope for now).
- No live metrics (heart rate, calories, ...).
- No shared/multi-user state.

---

## 2. Tech Stack & Constraints

| Layer       | Choice                                             |
| ----------- | -------------------------------------------------- |
| Language    | TypeScript                                         |
| UI          | React Native                                       |
| Framework   | Expo (SDK 58)                                      |
| Routing     | expo-router                                        |
| Storage     | expo-sqlite                                        |
| Animation   | react-native-reanimated, react-native-gesture-handler |
| Slider      | @react-native-community/slider                     |
| Icons       | expo-symbols                                       |
| Volume key  | local module `modules/volume-key` (Android)        |

Constraints that follow from the stack:

- **Local only.** SQLite is the single source of truth; there is no remote
  API.
- **Screens are React components** routed by expo-router; all data access
  happens through a service layer (section 4), never directly from a screen.
- **Native projects are generated.** Native behaviour (e.g. the Android
  vibrate permission) is configured in `app.json`, never in `ios/` or
  `android/`.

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
- Dates are stored as UTC text (`started_at`, `ended_at`, from
  `toISOString()`), but everything the user sees, and every "which day"
  decision, uses the phone's local time.
- Every set holds a weight from the moment its session starts (the history
  seed, or `0` when there is none); `0` is a real, recorded weight and there
  is no "not recorded" value. Weights are stored with up to 3 decimals. No
  migration: `0`s saved by older builds simply read as 0 kg.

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

Also: at most one session is in progress at any time.

### 3.4 Lifecycle

```
create ──> active tail (hidden = false, parent_id NULL)

modify  ──> only the active tail can be modified.
           exercise list changed (members, order, sets, reps or rest):
             clone created as new tail (reuses exercise_id's, matched by
             name), old tail hidden.   [chain grows by one]
           title only: updated in place, no clone.
           tips only: the shared Exercise rows are updated, no clone.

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

reactivate ─> (from the archived plan's own view screen)
           if the archived plan has NO child (it is the tail, archived by a
           delete): simply un-hide it; it is active again with its own
           sessions and history, nothing else changes.
           otherwise: clone the archived plan as a child of the chain's
           CURRENT tail; the clone becomes the new active tail (the old
           tail, if it was still active, is hidden). The archived plan stays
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
They are synchronous; a rule violation throws an error that the screen shows
in an alert.

### 4.1 WorkoutService (`src/services/workout.ts`)

| Operation                     | What it does                                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `createPlan(input)`           | New chain root: active, `parent_id` NULL. Validates the input (section 7, rule 10).                                                |
| `modifyPlan(plan, input)`     | Applies the modify rules of §3.4 to the active tail; returns the clone's id or the same id.                                        |
| `deletePlan(plan)`            | **Decides soft vs hard, per workout.** Only the tail can be deleted. No sessions → hard-delete, then propagate; sessions → hide.   |
| `runDeferredHardDelete(plan)` | Enforces I1 starting at a plan and walking up the chain (after a hard delete or a session delete).                                 |
| `reactivatePlan(plan)`        | Un-hides an archived tail in place; otherwise clones the archived plan as a child of its chain's current tail (the clone becomes active). |
| `getActivePlans()`            | All active plans (one per chain) as cards, MRU-ordered.                                                                            |
| `getEstimatedDuration(plan)`  | Average of `ended_at − started_at` over the plan version's completed sessions; `null` if none.                                     |
| `getPlanDetail(plan)`         | One plan version (active or archived) for the view and edit screens.                                                               |

### 4.2 TrackingService (`src/services/tracking.ts`)

| Operation                                      | What it does                                                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `sessionInProgress()`                          | The single in-progress session, if any.                                                                      |
| `startSession(plan)`                           | Creates the session with one row per exercise and per set (target reps, weight = seed or 0, feedback prefilled). Refused if one is in progress. |
| `getTrackingState(plan)`                       | What the tracking screen shows: seeds, slider ranges, the in-progress session's recorded values.            |
| `updateSet(session, exercise, set, values)`    | Writes reps and/or weight (rounded to 3 decimals) of one set; works on in-progress and completed sessions.   |
| `setFeedback(session, exercise, text)`         | Writes an exercise's feedback; empty text is stored as no feedback.                                          |
| `completeSession(session)`                     | Sets `ended_at`.                                                                                              |
| `deleteSession(session)`                       | Removes a session (also how Discard works), then runs the deferred hard delete on its plan.                  |
| `lastWeightForSet(plan, exercise, set)`        | The weight seed (section 7, rule 4).                                                                         |
| `lastFeedbackForExercise(plan, exercise)`      | The feedback prefill (section 7, rule 5).                                                                    |
| `getExerciseHistory(plan, exercise)`           | All recorded sets of that exercise in completed sessions across the **whole plan chain** (matching by `exercise_id`). |
| `getSessionDays(year, month)`                  | The days of a month with at least one completed session (progress calendar).                                |
| `getDaySessions(date)`                         | The completed sessions of one day (day screen).                                                              |
| `getSessionReplay(session)`                    | What a session recorded (session screen).                                                                    |

---

## 5. Data Structures (view models)

Screen-ready TypeScript shapes the services return; views render them
directly. `src/services/types.ts` has the exact fields.

| Struct                  | Used by                          | Contains                                                                                                   |
| ----------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `PlanCard`              | home screen                      | `id`, `title`, `estimatedDurationSeconds?`, `lastTrackedAt?`                                               |
| `PlanDetail`            | view / edit screens              | `id`, `title`, `parent` (id + title, or null), `exercises: ExerciseBlock[]`, `archived`, `canReactivateParent`, `hasChild` |
| `ExerciseBlock`         | view / edit / create input       | `name`, `tips?`, `sets`, `reps`, `restSecs`                                                                |
| `TrackingState`         | tracking screen                  | plan + per exercise: name, tips, feedback; per set: `setIdx`, `targetReps`, `reps`, `weight`, `hasHistory`, `seed`, `sliderMin`, `sliderMax`, `restSecs`, `isLast` |
| `SessionSummary`        | day screen                       | `id`, `workoutTitle`, `startedAt`, `durationSeconds?`                                                      |
| `SessionReplay`         | session screen tab 1             | `planId`, plan title + per exercise: `exerciseId`, name, recorded sets (reps, weight), feedback            |
| `ExerciseProgressPoint` | session screen tab 2             | one recorded set per point: plan version, date, set index, reps, weight                                    |
| `InProgressSession`     | Resume card / card-tap guard     | `id`, `planId`, `planTitle`, `startedAt`                                                                   |

Rest-timer state is **not** part of `TrackingState`: it belongs to the
tracking screen.

---

## 6. Screens & Navigation

Route map (source of truth: `screen_map`), under `src/app/`:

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
│   └── _layout.tsx            <- bottom navigation bar: Workouts | Progress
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

The two top-level entries, Workouts and Progress, are a **bottom navigation
bar** with icons (a dumbbell and a trend chart).

Built so far: home, create, edit, view, tracking and session detail. Progress
and day are still placeholders (sections 6.6–6.7 describe the target).

### 6.1 Home — `(tabs)/workouts/index`

- App bar titled **"Workout plans"** with a **"+"** button → create. Text
  inside the screen doesn't repeat the word "workout".
- All **active** plans as **cards**, sorted MRU (latest **completed**
  session first; never-tracked plans last). Typically ~4 active cards — a
  description of typical use, **not** a limit.
- Each card shows the plan **title**, **"Last tracked 21 Oct"** (or
  "Never tracked") and **"≈ 52 min"** (or "No duration estimate"). A
  session in progress doesn't change any of this.
- While a session is in progress, a compact **"Resume"** card is pinned
  just above the tab bar, separate from the plan list (divider line,
  accent stripe — it is not a plan card). It is an **addition**: the plan
  being tracked keeps its own card in the list, unchanged. It is **one
  card shared** by every screen of the Workouts and Progress tabs, the
  Progress day screen included (§6.6, §6.7): like the tab bar, it stays
  still when you switch tabs. It doesn't show on screens opened over the
  tabs. It shows the plan title and when
  the session started ("Started today at 14:32" / "Started 21 Oct, 14:32"). **Tap** →
  back into tracking; **hold** → popup _resume / complete / discard_. It
  disappears once the session is completed or discarded. No popup appears
  on its own when the app opens.
- No plans → a centred "No plans yet." with a create button.
- **Tap card** → start tracking that plan (if a session is in progress:
  popup _resume / complete / discard_; discard asks for confirmation).
- **Hold card** → menu **View / Edit / Delete**; Delete asks for
  confirmation.

### 6.2 Create — `workouts/create`

- New plan (new chain root): title + exercise list (name, tips, sets, reps,
  rest). **Exercises are reorderable by dragging.** Saved plan is active and
  appears on home.
- Saving is refused, with a message, for: a blank title, a blank exercise
  name, sets or reps that aren't positive whole numbers, a negative rest, or
  no exercises.

### 6.3 View — `workouts/view/[programId]`

- Title, **link under the title to the parent** (when the plan has one — this
  works even when the parent is archived).
- One **exercise block** per exercise, in order: name, tips, sets, reps, rest.
- When the **viewed plan itself is archived**, a **reactivate** control is
  shown. Reactivating an archived **tail** (no later version) just makes it
  active again; any other archived version is cloned as a child of the
  chain's current tail (the clone becomes the new active tail). The
  confirmation says which of the two will happen. An active plan never
  shows it.
- A missing plan shows "Plan not found".
- An **X** in the app bar closes the whole chain of view screens opened
  through parent links in one tap, returning to whatever opened the first
  one (the home list, a session, ...). Back still goes back one view.

### 6.4 Edit — `workouts/edit/[programId]`

- The create form, prefilled. **Exercises are reorderable by dragging.**
  Same validation as create.
- Saving follows the modify rules of §3.4 (clone when the exercise list
  changes, in place for title or tips only).
- An archived or missing plan shows "This plan can't be edited" instead of
  the form. The UI never links to editing an archived plan; this guards
  direct links.

### 6.5 Tracking — `workouts/tracking/[programId]`

- Opens the session in progress for that plan; it never starts one itself
  ("No session in progress for this plan" otherwise).
- Per **exercise**: name and **tips** (shown once), its sets, and a feedback
  field.
- Per **set**:
  - **reps** label starting at the plan's target reps, with +/− buttons;
  - **weight**: slider seeded with the last weight used for _that set index_
    of _that exercise_ in the chain's completed sessions (0 included), range
    = seed ± 50% (0 … 100 when the seed is 0), step 0.5, saved when
    released. With no history the slider runs 0 … 100 and starts at 0.
    Tapping the weight label lets you type a value (0 is valid); one outside
    the range re-centres the slider on it.
  - **cascade:** the **first** time you set the weight of **set 1** (slider
    or typed) while the screen is open, and set 1 has no history, every set
    without history **below** it gets that value and range too. After that,
    and for any other set, a weight change only touches its own set. Leaving
    the screen and coming back lets set 1 cascade once more. Sets with
    history are never touched by a cascade.
  - a **rest timer** — every set has one, the last included.
- **Rest timers:**
  - run in strict screen order across the whole workout: a timer can be
    started (**Rest**) or **Skipped** only when every timer above it is
    done or skipped and no timer is running or ringing;
  - the bar fills left to right; at zero the phone **vibrates repeatedly,
    with no sound**, and the bar turns red until you press **Stop**, press
    volume-down (Android), turn the screen off, background the app or leave
    the screen. A timer that ran out while you were away just finishes;
  - done and skipped timers turn green and **cannot be restarted**;
  - timers are kept in memory only: they reset if the app restarts.
- **Saving:** a set is saved with its displayed reps **and** weight when its
  timer reaches zero or is skipped. Every change to reps or weight is also
  saved immediately, so sets stay editable before and after their timer.
- Per **exercise**, a **feedback** field:
  - prefilled with the feedback of the chain's last completed session for
    that exercise (a cleared feedback stays cleared);
  - clear button; unmodified value is kept as-is;
  - saved when you finish editing, and again on Complete (so text still
    being typed is not lost).
- **Complete** button at the bottom:
  - if any timer isn't done or skipped, asks "Complete workout?" first,
    saying how many; weights are not checked (every set has one, 0 included);
  - on completion: `ended_at` is set and you return home. Complete saves no
    set values itself.

### 6.6 Progress — `(tabs)/progress/index` _(built)_

- **Datepicker**, defaulting to today.
- **Month calendar** as a grid of day circles; days with ≥ 1 completed
  session are **highlighted and clickable** → `day/[date]`.
- A session in progress shows up nowhere under Progress (calendar, day
  screen, session screen, graphs) until it is completed; discarding it
  leaves no trace.
- While a session is in progress, the same shared **"Resume"** card as on
  home (§6.1) sits above the tab bar, below the calendar, with the same tap
  and hold behaviour; it is the way back to that session. Completing it from
  the card highlights its day right away.

### 6.7 Day — `(tabs)/progress/day/[date]` _(built)_

Only completed sessions count here.

- Exactly **one** session that day → **auto-open** its session screen.
- **Two or more** → list of cards: workout title, start time, duration;
  tap → the matching session screen; **long-press** → confirm dialog, then
  the session is deleted and the list reloads.
- While a session is in progress, the shared **"Resume"** card (§6.1) sits
  above the tab bar here too. Completing or discarding it from the card
  reloads the list (completing it adds it to today's list).

### 6.8 Session detail — `progress/session/[sessionId]` _(built)_

Two tabs, switched by tapping the tab bar or swiping left/right on the
content (except when the swipe starts inside a graph, where points are
drawn), with a sliding transition. Switching keeps an unsaved Replay edit.

The **workout title is a link** (accent colour) to the view screen of the
session's own plan version — the way to reactivate an archived plan from
its history. Back returns to the session.

- **Tab 1 — Replay:** the session's exercises in order, view-style, showing
  what was **actually recorded**: per-set reps and weights (in kg, up to 3
  decimals, "0 kg" for 0) and, at the bottom of each card, the feedback
  (nothing when there is none). An **Edit button** makes the recorded fields
  (set reps, set weight labelled kg, feedback) editable; a blank or invalid
  value blocks Save with a message; saving updates the session's recorded
  data. Next to Edit (hidden while editing) a red **Delete** asks "Delete
  this session?" and, if confirmed, deletes the session and goes back to
  the **Progress calendar**, even when the session was opened from a day
  screen. This is the only way to delete a day's only session, since that
  day opens the session directly.
- **Tab 2 — Graphs:** one graph per exercise in the session, drawn from all
  completed sessions of that exercise in the plan's chain, rendered with an
  SVG module in a list view whose **scroll events bubble up** so the list
  feels scrollable. **Solid line** for sessions of the session's own plan
  version; **dotted line** for sessions from the rest of the chain (the
  "family"). Each graph has two lines, **blue** for the average weight and
  **red** for the heaviest weight of every session, 0 weights included
  (equally spaced, oldest first, y axis labelled in kg, with a legend:
  "Average", "Heaviest"); on both lines a segment is solid only between two
  points of the session's own plan version. Every session of the chain is
  plotted, including ones newer than the opened session. The y axis always
  **starts at 0 kg** (the baseline, nothing below it) and goes up to the
  next multiple of 5 kg above the heaviest weight recorded for the exercise
  (e.g. 55 kg for 53.75 or for 50), labelled only at 0, halfway and the top,
  with no grey guide lines; an exercise with only 0 kg sets still shows its
  graph (axis up to 5 kg), flat on the baseline. Where a session's red and
  blue points would sit on top of each other (less than 3 pixels apart),
  the red one is drawn 3 pixels higher so both stay visible; everywhere
  else red is drawn at its true weight. Sessions are not drawn as dots,
  except the opened session, whose points are **bigger dots** in their
  line's own colour (blue / red, no vertical line); the legend only names
  the two lines. If it recorded no sets of that exercise, no dot shows until
  a session is tapped (a graph with a single session always shows its dots).
  **Tapping anywhere in the area where points are drawn** picks the session
  closest to the tap from left to right (how high you tap doesn't matter),
  shows its two dots and opens both its tooltips: "Heaviest" with its exact
  weight (e.g. "65 kg") right above the red point and "Average" (e.g.
  "62.5 kg") right below the blue one. When the two points are close, or the
  two tooltips would overlap or hide a dot, they are shown stacked together,
  "Heaviest" above "Average". Tooltips always stay fully inside that area,
  moving to the other side or squeezing inside when there is no room. Each
  graph can have its own session open, several graphs at once. Tapping that
  area again closest to the same session, or tapping the graph's card
  outside it (title, legend, axis labels), closes that graph's tooltips;
  tapping closer to another session moves them there; tapping between the
  cards closes them on every graph. With a session open, dragging sideways
  from it slides the selection along the sessions under your finger, and
  it stays where you let go. Swiping sideways inside that area never
  changes tab; dragging up or down over a graph still scrolls the list.
  Above the graphs, an **"Include
  other versions"** switch controls all of them at once. It is **on every
  time the screen opens** (the choice is not remembered) and then shows the
  whole chain as described above. Turned off, each graph only shows the
  sessions of this session's own plan version, so every line is solid and
  the weight axis and dates fit just those sessions; an exercise that was
  only recorded on other versions says "No recorded weights on this
  version". Flipping the switch closes every graph's tooltips.

---

## 7. Global Rules & Edge Cases

1. **Single in-progress session.** At most one session may have `ended_at`
   NULL. A new session cannot start while one is in progress; the home
   screen shows a **Resume card** for it, and the _resume / complete /
   discard_ choice is surfaced **on Resume-card hold** and **on
   workout-card tap**.
2. **Day attribution.** A session belongs to the **local** day of its
   `started_at` (the phone's timezone), not to the UTC date it is stored
   with: a session started at 00:30 on the 29th shows on the 29th.
3. **Rest timers:** one per set, the last included; strict order across the
   workout, one at a time, skippable, non-restartable; repeating vibration
   with no sound until stopped.
4. **Weight seeding:** by (exercise, set index) within the plan chain, from
   completed sessions only, 0 included; no history → a 0 … 100 slider at 0,
   whose first value on set 1 per screen visit cascades to the sets without
   history below it.
5. **Feedback prefill:** from the chain's most recent completed session for
   that exercise; may be empty; kept as-is when unmodified.
6. **Completion gate:** every timer done or skipped, else explicit
   confirmation.
7. **Completed sessions only** count for MRU order, the last tracked date and
   the duration estimate, all per plan version.
8. **Archived (hidden) plans are read-only** — reachable only through their
   sessions (progress screens) and through the parent links of later
   versions; their own view screen offers **reactivation** (an archived tail
   is un-hidden; any other version is cloned onto the current tail). They can't be edited, and a non-tail plan is never
   directly deletable in the UI.
9. **Deferred hard delete:** the service removes a hidden plan automatically
   once its last session is deleted (I1 then allows it); the UI never sees
   "hard vs soft". Hard deletion is per-workout and propagates only as a
   consequence of I1.
10. **Plan validation:** a title, a name for every exercise, whole positive
    sets and reps, a rest of zero or more seconds, and at least one exercise.
11. **Service/view contract:** screens call service methods that are trivial
    to invoke from a hook (simple call, ready-to-render result), and do no
    querying, sorting, or rule enforcement themselves. The service
    implementation may be non-trivial internally — it owns all data access,
    rule enforcement, and aggregation.
12. **Dialogs:** every alert, confirmation and context menu is an in-app
    dialog styled like the rest of the app (theme colors, light and dark,
    destructive actions in red) rather than the native OS alert. Tapping
    outside it (or Android back) closes it as if Cancel were pressed — or
    simply closes it when there is no Cancel; tapping inside does not.
    Choosing an action that needs confirmation (e.g. Delete in a card's
    context menu) replaces the menu with the confirmation.

---

## 8. Known Limitations & Open Decisions

- Rest timers don't survive an app restart; a set whose timer was running
  when the app was killed keeps only the values you edited.
- Database operations are synchronous; making them async is a future item.
- Session **delete** has UI only via Discard and the day-screen long-press;
  the deferred hard delete is its consumer.
- Graph rendering specifics (which metric: weight / reps / estimated 1RM,
  ...) are a design decision, except the line-style rule (solid = own plan
  version, dotted = rest of the chain), the zero-based weight axis, the
  bigger dots marking the opened session, the tap-to-show weight
  tooltips and the "Include other versions" switch.
- The backlog lives in `guidelines/fixme` and `guidelines/future releases`.
