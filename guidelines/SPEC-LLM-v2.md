# GymTracker — Normative Specification v2 (LLM edition)

## 0. How to use this document

- Normative source of truth for GymTracker's **behaviour**. On any conflict with
  `openspec/specs/**`, this file wins; fix the other document.
- It states observable behaviour and constraints only. It does not prescribe
  function names, file layout, view-model fields, timings, pixel sizes or
  other implementation detail; those live in code, `openspec/` designs and
  `guidelines/db_schema` / `guidelines/screen_map`.
- A change that alters product behaviour SHALL update this file in the same
  change.
- Keywords MUST / MUST NOT / SHOULD / MAY as in RFC 2119. Rule ids (`R-…`) are
  stable; cite them in proposals, designs and tasks. Ids kept from v1 keep
  their meaning; `R-CMP-*` ids are new (component behaviour extracted from
  the screens).
- UI strings in `"quotes"` are exact. Where no string is given, wording is free.
- Status tags: **[built]** implemented; **[not built]** specified only.

Structure: §1 DB layer (data and its integrity) · §2 Session layer (tracking
domain rules) · §3 Mechanisms (cross-cutting behaviour) · §4 Screens ·
§5 Components (reusable behaviour screens rely on).

---

## 1. DB layer

### 1.1 Scope

- R-SCOPE-1: Fully offline. No server, accounts, network access, sync,
  export/import, live metrics or multi-user state.
- R-SCOPE-2: All data lives in one local SQLite database, created and
  migrated automatically on first use.
- Platform: Expo (React Native, TypeScript), routing by expo-router, native
  configuration only through `app.json` and config plugins (never by hand in
  generated native projects). Volume-down capture exists on Android only.

### 1.2 Schema

```
WorkoutPlan      id, title, parent_id (UNIQUE, self-ref, nullable), hidden (0|1)
Exercise         id, name, tips (nullable), slider_step (> 0, default 0.5)
WorkoutExercise  id, exercise_id, workout_id, position, sets, reps, rest_secs,
                 rir (integer 0..5, default 2)
                 UNIQUE (workout_id, position)
Session          id, workout_id, started_at, ended_at (nullable)
SessionExercise  id, session_id, wk_ex_id, feedback (nullable)
SessionSet       id, sess_ex_id, set_idx (1-based), reps, weight
```

- `Session.workout_id` references the exact plan version tracked.
  `SessionExercise.wk_ex_id` references the exact `WorkoutExercise` row.
- R-DB-TIME: Timestamps are stored as UTC ISO-8601 instants and nothing else.
  Everything the user sees, and every "which day" decision, uses the device's
  current local timezone (R-SES-DAY).
- R-DB-SLIDER-STEP: `Exercise.slider_step` is the granularity of that
  exercise's weight slider (R-TRK-4), in weight units: a finite number > 0,
  0.5 unless set otherwise. Like tips it belongs to the `Exercise`, so every
  plan using the exercise shares it. A database created before the column
  existed gains it on first use, every existing exercise reading 0.5.
- R-DB-RIR: `WorkoutExercise.rir` is the exercise's RIR (reps in reserve)
  target in that plan version: an integer from 0 to 5. Like reps it belongs
  to the plan version's exercise row, not to the shared `Exercise`, so two
  plans using one exercise can have different targets, and changing it
  saves a new version (R-PLAN-MODIFY). A database created before the column
  existed gains it on first use, every existing plan exercise reading 2.
- R-DB-WEIGHT: `SessionSet.weight` always holds a finite weight ≥ 0; 0 is a
  recorded weight like any other (no "not recorded" value). Weights are
  stored rounded to 3 decimals. A `SessionSet` row exists only once its set
  is stored (R-SES-RECORD, R-SES-COMPLETE): a completed session holds every
  set of its exercises, one in progress the sets performed so far, in order.
- R-DB-EXERCISE: `Exercise` rows are the identity of an exercise **by name**
  and MAY be shared by any number of plans, in the same chain or not.
  `WorkoutExercise` rows are never shared: every plan version owns its own.
  Consequence: tips belong to the `Exercise` and are shared by every plan that
  uses it; editing tips in one plan changes them in all of them (and never
  creates a version, R-PLAN-MODIFY). History and seeding are nevertheless
  scoped to a chain (R-SES-HISTORY, R-SES-SEED).

### 1.3 Terms

- **Chain**: the plans linked by `parent_id`. **Root**: `parent_id` NULL.
  **Tail**: the plan with no child.
- **Active**: `hidden = 0`. **Archived**: `hidden = 1`.
- **Completed session**: `ended_at` not NULL. **In-progress session**:
  `ended_at` NULL.

### 1.4 Invariants

- R-INV-1: Two plans MUST NOT share a `parent_id`.
- R-INV-2: Each chain has at most one active plan, and it is the tail.
- R-INV-3 (I1): A plan MUST NOT be hidden while it has neither a tracked
  session nor a child. Such a plan is hard-deleted instead.
- R-INV-4: At most one session in the database has `ended_at` NULL.

### 1.5 Plan rules

- R-PLAN-CREATE: Creating a plan inserts a new chain root (active) with its
  exercises in the given order.
- R-PLAN-VALIDATE: Create and modify MUST reject, persisting nothing, and
  regardless of the caller (R-LAYER-2): blank title; empty exercise list;
  blank exercise name; sets or reps not a positive integer; RIR missing or
  not an integer from 0 to 5 (R-DB-RIR); rest negative or not an integer;
  slider step not a finite number > 0. Title and names are
  trimmed.
- R-PLAN-MODIFY: Only the active tail can be modified.
  - Exercise list changed → **modify-as-clone**: insert a clone as active
    child of the original and hide the original. A change of the list means
    any of: an exercise **added, removed or reordered**, an exercise
    renamed, or any exercise's **sets, reps, RIR target or rest** changed.
    Past sessions stay on the original, with the targets they were tracked
    with. A reactivation clone copies the RIR targets too.
  - Only the title changed → update in place; no clone.
  - Only tips and/or slider steps changed → update the shared `Exercise`
    rows (R-DB-EXERCISE, R-DB-SLIDER-STEP); no clone. With a list change,
    the shared rows are updated too.
  - A version's exercises are matched to `Exercise` rows by name.
- R-PLAN-DELETE: One user action; the UI never shows soft vs hard. Only the
  active tail can be deleted.
  - No sessions → hard-delete it, then apply R-PLAN-DEFERRED upward.
  - Has sessions → hide it (archive). Nothing else changes.
- R-PLAN-DEFERRED: Whenever a plan may now violate I1 (after a hard delete of
  its child, or after one of its sessions is deleted), hard-delete it and
  repeat on its parent; stop at the first plan that is active, has a session,
  or has a child.
- R-PLAN-REACTIVATE: An archived plan P can be reactivated.
  - P has no child → un-hide P in place; nothing else changes.
  - P has a child → clone P as the new child of the chain's current tail T;
    the clone is active; T is hidden; P stays hidden.
- R-PLAN-MRU: Active plans are ordered by the start of their latest
  **completed** session, descending, ties by creation order; plans with no
  completed session come last, by creation order. Computed per plan version.
- R-PLAN-ESTIMATE: Estimated duration of a plan version = median duration
  of its 10 most recent completed sessions, by start (all of them when it
  has fewer), an even count taking the mean of the two middle durations;
  none when it has none. In-progress sessions and unusable ones (ended
  before or when they started, e.g. completed after the clock moved back,
  R-SES-COMPLETE) never count, nor take one of the 10 places.
- R-PLAN-COLOR: Every plan chain has a colour slot, **never stored**: the
  0-based rank, by id, of its root (the plan with no parent) among all roots
  in the database, hidden ones included. Every version of the chain has its
  root's slot, so modify-as-clone, renaming, archiving and reactivating
  never change any slot; only removing a root row (the hard delete of a
  never-tracked plan, R-PLAN-DEFERRED) shifts the chains after it down one.
  A plan on a corrupt cycle has no root and no slot. The screens map a slot
  to a colour of a 5-colour palette, slot mod 5 (R-HOME-2, R-PROG-2).

---

## 2. Session layer

- R-SES-START: Starting a session is allowed only for an active plan and only
  when no session is in progress (R-INV-4). It atomically creates the
  session (`ended_at` NULL), one session exercise per plan exercise in plan
  order with feedback prefilled per R-SES-FEEDBACK, and **no session set**:
  sets are stored as they are performed (R-SES-RECORD) or on completion
  (R-SES-COMPLETE).
- R-SES-DAY: A session belongs to the local calendar day of its start, never
  to the UTC date of the stored text (00:30 on 29 Oct in UTC+1 belongs to
  29 Oct).
- R-SES-SEED: The weight seed of set k of exercise E is the weight of set k of
  E in the most recent **completed** session of the chain that has that set
  (0 included). No such set → no seed.
- R-SES-FEEDBACK: The feedback prefill of E is the feedback of E in the
  chain's most recent **completed** session containing E, even when that
  value is empty (a cleared feedback stays cleared).
- R-SES-RECORD: A set of an in-progress session is stored by inserting it
  with its reps (integer ≥ 0) and weight (finite ≥ 0, 0 included), strictly
  in order within its exercise: every earlier set of the exercise must
  already be stored; a gap, a set already stored or an index outside the
  exercise's set count is rejected. Other exercises do not matter: exercises
  can be recorded in any order or interleaved. A stored set's reps and
  weight can then be rewritten any number of times (Replay, R-SESS-4).
  While the session is in progress, the **last** stored set of an exercise
  (its highest stored index) can be deleted (un-recorded), so it can be
  stored again; never an earlier one, which would leave a gap, never a set
  that isn't stored, never on a completed session.
  Feedback can be written any number of times; empty or whitespace-only text is stored as
  empty. The start and end of a **completed** session can be rewritten too;
  a session that does not exist, a value that is not a stored-form instant
  (R-DB-TIME), an end before the start and an end after the current time
  are rejected. Of the session **in progress** only the start can be
  rewritten: an end (only completing sets it, R-SES-COMPLETE) and a start
  after the current time are rejected, and its end stays NULL. A new start
  moves the session to the local day of that start in every date-based read
  (R-SES-DAY). Invalid values are rejected and nothing is written.
- R-SES-COMPLETE: Completing first stores, in order, every set not yet
  stored with **0 reps** ("not performed") and a weight given by the caller
  for that set, else its seed (R-SES-SEED), else 0; then it sets the end time
  to now, or to the start time if the clock has moved back before it (a
  session never ends before it starts); all in one transaction. The home completion (R-HOME-7) gives no
  weights, so those sets get their seeds. Completing a completed session
  changes nothing and keeps its original end time.
- R-SES-DELETE: Deleting a session removes it with its exercises and sets,
  then applies R-PLAN-DEFERRED to its plan. Discarding the in-progress
  session is a delete.
- R-SES-HISTORY: The history of exercise E for plan P contains every
  performed set of E (reps > 0; 0 weights included) in the **completed** sessions of every version of P's
  chain, oldest first, each tagged with its plan version and with E's
  settings in that version (sets, reps, RIR target and rest, from the set's
  own plan exercise row). Other chains are
  excluded even when an exercise name matches. An in-progress session
  contributes nothing until completed. The read MAY take a date range, from
  one local calendar day to another, both included: only sets of sessions
  that started inside it are returned (a session belongs to its local day,
  R-SES-DAY; 23:30 on the last day is inside). Without a range, every set of
  the chain is returned. Sets with 0 reps (not performed, R-SES-COMPLETE) are
  left out of the history and of the reads built on it (whether E has any
  history, the latest session in a window), so completing early never draws
  sets that were not lifted; seeds (R-SES-SEED) still read them.
- R-SES-PROGRESS-READS: Day and month reads of sessions (which days of a
  month have sessions; which sessions a day has) consider completed sessions
  only and group by local day (R-SES-DAY), including sessions of archived
  plan versions. The calendar's month read gives each such day its number of
  sessions and, when it has exactly one, that session's chain colour slot
  (R-PLAN-COLOR).
- R-SES-LATEST-IN-WINDOW: For exercise E, plan P and two instants A < B, the
  start time of the most recent **completed** session of any version of P's
  chain with a recorded set of E that started strictly after A and no later
  than B (A excluded, B included), or none. Sessions in progress, other chains
  and sessions without a set of E never count.
- R-SES-HAS-HISTORY: For exercise E and plan P, whether E has any set in a
  **completed** session of any version of P's chain, regardless of any date
  range (sets only in an in-progress session or in another chain → no).

---

## 3. Mechanisms

### 3.1 Layering

- R-LAYER-1: Screens obtain ready-to-render results from the service layer
  with simple calls. Screens MUST NOT query the database, sort, or enforce
  domain rules.
- R-LAYER-2: The service layer is the only code touching the database and the
  sole guardian of consistency: it enforces every rule of §1 and §2 for any
  caller (screens may also pre-check as a courtesy) and rejects violations
  with an error whose message the screen shows (R-NAV-4).
- R-LAYER-3: Screen-only state (timer status, slider ranges after typing,
  drafts, open tooltips) MAY live in the screen.

### 3.2 Navigation

- R-NAV-1: Routes follow `guidelines/screen_map`.
- R-NAV-2: Top level is a **bottom navigation bar** with two entries and
  icons: Workouts (dumbbell) and Progress (trend chart). No others.
- R-NAV-3: Stack screen titles: create `"New plan"`, edit `"Edit plan"`, view
  `"Plan"`, tracking `"Workout"`.
- R-NAV-4: Every alert, confirmation and context menu is an in-app themed
  dialog (never the OS alert): a rounded surface over a dimmed backdrop in
  the app's light/dark colours, destructive buttons in red. Tapping outside
  the surface (or Android back) closes it with the outcome of its cancel
  button, or no action when it has none; taps on the surface don't close it.
  A button that opens another dialog replaces the current one.
- R-NAV-5: Every pushed screen (from a tab, or the day screen inside the
  Progress tab, which keeps the tab bar in place) enters by sliding in from
  the right across the full width, and slides back out to the right on Back.
  On Android it never uses the system's short-distance, fading push.
- R-NAV-6: The session, plan view and tracking screens have their stored data
  from their first frame, so none of them slides in blank; opening one reads
  its data once. Each still reloads when the user returns to it, and a load
  failure or a missing record is reported as before (the same dialog, once).

### 3.3 Rest timers and alarm

- R-TRK-7: Every set, the last of each exercise included, has a rest timer of
  the exercise's rest time. States: idle → running → ringing → done;
  running → done (ended in its final countdown, R-TRK-8); idle → skipped.
- R-TRK-8: A timer can be started (`"Rest"`) or skipped (`"Skip"`) only when
  it is idle, no timer of the session (any exercise) is running or ringing,
  and every earlier timer of the **same exercise** is done or skipped;
  earlier exercises do not gate it, so exercises can be interleaved. A done
  or skipped timer never restarts, except that the last stored set of an
  exercise can be un-recorded by holding its badge for half a second, while no
  later timer of the exercise is running or ringing (R-SES-RECORD): its row
  is deleted and its timer is idle again (R-TRK-9, R-TRK-10). A running
  timer can be reset to idle by holding its badge for half a second
  (R-TRK-9); its set stays
  unstored. Its last 10 seconds
  (all of it when its rest is 10 s or less) are its **final countdown**:
  then a tap on its badge ends it at once as done, without ringing, its set
  stored with the reps and weight it shows (R-TRK-10) and its card moving on
  as for a timer that ended while away (R-TRK-15); before it a tap does
  nothing. Holding still resets, in or out of the final countdown. Skip held
  for half a second skips with 0 reps: the set's shown reps become 0, then it
  is skipped exactly as by a tap, under the same gating (a disabled Skip
  ignores the hold).
- R-TRK-10: A set is completed when its timer reaches zero (ringing included)
  or is skipped; at that moment the displayed reps **and** weight are stored
  (R-SES-RECORD; an untouched seed or 0 included). A skip by holding Skip
  (R-TRK-8) stores 0 reps and the weight shown. Before that, reps and
  weight edits are kept on screen only and nothing is written; leaving the
  screen drops them (the set shows its seed again), except for a set whose
  timer is running, which keeps them until it is stored. A running timer
  reset by holding its badge (R-TRK-9) writes nothing: its set stays open
  with the values it shows. An un-recorded set (R-TRK-8) reopens editable,
  showing the reps and weight it was stored with, and the card stays on it;
  leaving the screen drops those values to the seed, like any unstored set.
  A completed set is
  **read-only** on the tracking screen: its − / +, slider and weight label
  ignore input (corrections go through Replay, R-SESS-4).
- R-TRK-11: Reaching zero in the foreground rings: repeating vibration, **no
  sound**. Ringing ends on `"Stop"`, volume-down (Android; the volume does
  not change), the app leaving the foreground, or leaving the tracking
  screen. A timer that reached zero while the app or screen was away
  finishes as done without ringing. However it ends, the vibration stops at
  once and the timer is done; its red hourglass (R-TRK-9) finishes the half
  turn it is in, then the done check shows, and only then does its card move
  on (R-TRK-15). Leaving the screen needs no move: on return the card opens
  on its first open set.
- R-TRK-12: Progress comes from the database: on opening, a stored set counts
  as completed (its timer done, read-only) and an unstored one as open (idle),
  so the next timer is startable at once, also after an app restart or when
  timers were never used. Only a running or ringing timer, and the values
  shown, are kept in memory while the app process lives; a timer running when
  the app is killed returns to idle with its set unstored.

### 3.4 Weight input rules

- R-TRK-4: Every set offers a weight slider starting at its weight (the
  stored one, else the seed, else 0); the value is set when the slider is
  released, and stored when the set is completed (R-TRK-10).
  - Seed > 0: step = the exercise's slider step (R-DB-SLIDER-STEP), range =
    seed − 10 steps … seed + 10 steps, the lower bound never below 0 (seed
    100, step 0.5 → 95 … 105; seed 3 → 0 … 8). Bounds are rounded to 3
    decimals.
  - No seed (a set without history, whose weight starts at 0, or a seed of
    0): 0 … 100 in steps of 1, whatever the exercise's slider step.
- R-TRK-5 (cascade): the first weight change of set 1 of an exercise during a
  screen visit, when set 1 has no history, sets the value for set 1 and
  every set without history below it, which also take its range and step.
  Any other
  weight change sets only that set. Nothing is written: each set is stored
  with the value it shows when its own timer is consumed (R-TRK-10). Sets with history never receive a
  cascade. Leaving the screen and returning lets set 1 cascade again.
- R-TRK-6 (typed weight): tapping the weight label turns it into a text
  field holding the current weight. A valid weight ≥ 0 (0 included) is
  set; inside the current range the range is kept, a weight outside it
  becomes the seed and the range is recomputed from it by R-TRK-4, with the
  exercise's slider step (seed 80, step 0.5: 75 … 85; typing 140 → 135 …
  145; typing 0 → 0 … 100 in steps of 1), cascading only when R-TRK-5
  applies. Invalid input changes nothing and keeps the old weight.

### 3.5 In-progress session handling

- R-HOME-7: In-progress choice: Resume (open its tracking screen), Complete
  (R-SES-COMPLETE with no weights: every unstored set is stored with 0 reps
  and its seed), Discard (asks `"Discard this session?"`, then
  R-SES-DELETE). It is shown on a tap on another plan's card while a session
  is in progress (a tap on the tracked plan's card resumes, R-HOME-5) and on
  Resume-card hold. On Resume-card hold only, it also offers Edit,
  right after Resume (order: Resume, Edit, Complete, Discard, Cancel): Edit
  opens the session detail (§4.8) of the session in progress, which stays in
  progress. It MUST NOT be shown automatically (launch, focus).
- R-PROG-2b: A session in progress appears nowhere under Progress
  (calendar, day screen, graphs) until completed. Its session detail is
  reachable only through Edit in the Resume-card hold choice (R-HOME-7); any
  other way to its route, a deep link included, shows `"Session not found"`.

### 3.6 Known limitations

- A timer running when the app is killed is lost (R-TRK-12): its set reopens
  unstored, at its seed, and its edits are gone.
- A forgotten weight on a set without history is saved as 0 and seeds 0 next
  time; the Complete prompt (R-TRK-14) is the only safeguard.
- The service layer is synchronous; async is a future item.
- Backlog lives in `guidelines/fixme` and `guidelines/future releases`; those
  items are not normative until added here.

### 3.7 Text fields and the keyboard

- R-KBD-1: On every screen with text fields (tracking, Create, Edit, and the
  session Replay in edit mode, the in-progress session's included), a field
  gaining focus is scrolled so it sits a little above the keyboard; for a
  multiline field (feedback, tips) its caret does, following it as the field
  grows. While the keyboard is open the scrollable area extends by its
  height, so fields at the end of the content rise too; the extra space goes
  when it closes. Sticky footers (Complete workout, Save) keep their place
  and may be covered by the keyboard. Every such screen scrolls in the one
  shared keyboard-aware scroll view, so they behave alike. Dragging a plan
  row to reorder it and swiping between Replay and Graphs work as before.

---

## 4. Screens

### 4.1 Home — Workouts tab [built]

- R-HOME-1: App bar title `"Workout plans"`, no actions. The list ends with an
  empty **new-plan card** (a centred plus, labelled `"Create plan"`) → create;
  holding it does nothing. Visible text inside the screen MUST NOT repeat the
  word "workout".
- R-HOME-2: One card per active plan in R-PLAN-MRU order: title;
  `"Last tracked <day> <short month>"` (year appended when not the current
  year) or `"Never tracked"`; `"N min estimated duration"` (N ≥ 1,
  rounded) or `"No duration estimate"`. A filled circle 16 dp across in the
  plan chain's colour (R-PLAN-COLOR, the colour its single-session calendar
  days have) sits near the card's top-right corner, 24 dp from its right edge
  and centred on the title's first line; a long title wraps before it, never
  running under it. It is decorative, never announced by screen readers.
- R-HOME-3: An in-progress session MUST NOT change any card's position, date
  or estimate.
- R-HOME-4: No active plans → centred empty state `"No plans yet."` with a
  create button (and no new-plan card).
- R-HOME-5: Tap a card → start a session for that plan and open tracking. If a
  session is in progress: a tap on the card of the plan being tracked (any
  version of its chain, e.g. the clone a mid-session edit made) opens that
  session's tracking directly, on the version it was started on, as the
  Resume card does; a tap on any other plan's card shows the in-progress
  choice (R-HOME-7) instead.
- R-HOME-6: Long-press a card → menu View / Edit / Delete. Delete asks for
  confirmation, then R-PLAN-DELETE; the card disappears.
- R-HOME-8: The shared Resume card (R-CMP-RESUME) is shown while a session is
  in progress, in addition to (never replacing) the tracked plan's card.

### 4.2 Create [built]

- R-CREATE-1: Form: title; exercise rows with name, tips (optional), slider
  step, sets, reps, RIR (between reps and rest), rest seconds; add and remove
  rows; starts with one empty row. A row's RIR starts empty, is never
  prefilled from another plan's exercise, and a blank, non-integer or
  out-of-range (0 to 5) RIR is rejected on save (R-PLAN-VALIDATE), never
  read as 0. A row's slider step starts at 0.5. When a row's name is committed
  (editing ends) and matches, after trimming, a stored exercise, the step is
  filled with that exercise's slider step, unless the user typed in the step
  field; a name matching nothing leaves the field as it is. A blank,
  non-numeric or ≤ 0 step is rejected on save (R-PLAN-VALIDATE).
- R-CREATE-2: Rows are reorderable by dragging; the saved order is the
  displayed order.
- R-CREATE-3: Save → R-PLAN-CREATE; on a validation error show a message and
  persist nothing; on success leave the screen, and the card appears on home.

### 4.3 Edit [built]

- R-EDIT-1: The create form prefilled with the plan, each row's slider step
  from its exercise and its RIR from the plan's target; same reordering, validation and step prefill on a
  committed name. Save → R-PLAN-MODIFY, then leave the screen.
- R-EDIT-2: Plan missing or archived → `"This plan can't be edited"` and no
  form. The UI offers no path to edit an archived plan; the guard covers
  direct links.

### 4.4 View [built]

- R-VIEW-1: Read-only: title; when the plan has a parent, a link under the
  title to the parent's view (also when archived); one block per exercise in
  order with name, tips (when present) and `"<n> sets · <n> reps · RIR <n> ·
  rest <n> s"` (`"1 set"` and `"1 rep"` in the singular). An archived version
  shows its own RIR targets.
- R-VIEW-2: Any version, active or archived, is viewable. Missing plan →
  `"Plan not found"`.
- R-VIEW-3: A Reactivate control is shown **only when the viewed plan itself
  is archived** → R-PLAN-REACTIVATE, whatever its parent's state. Its
  confirmation states the outcome: no child → `"This version becomes the
  active version again."`; otherwise `"A copy of this version becomes the
  active version of the plan."` On confirmation the user leaves the screen.
- R-VIEW-4: Data refreshes when the screen regains focus.
- R-VIEW-5: Every view screen (also "Plan not found") has an **X** at the
  right of the app bar that closes all consecutive view screens on top of the
  stack (those reached through parent links), returning to the screen that
  opened the first one. With one view it acts like Back; when views fill the
  whole stack it falls back to Back. Back still closes one view.

### 4.5 Tracking [built]

- R-TRK-1: Opens the in-progress session of the routed plan; it never starts a
  session. No such session → `"No session in progress for this plan"`.
  Resuming shows the values already recorded, read-only, and opens each card
  on its first unstored set (R-TRK-12, R-TRK-15).
  Beside the plan title it shows the time elapsed since the session started,
  in whole minutes like a recorded duration (`"12 min"`, at least 1), refreshed
  every second while the screen is open, with or without a running timer.
  While the screen slides in it shows the header, the `"Complete workout"`
  button and one plain placeholder block per exercise (no controls); the
  cards replace the blocks once it has arrived (or shortly after, when a link
  opens it with no slide), and then the exercise to work on is brought into
  view (R-TRK-16).
- R-TRK-2: One card per exercise: name, tips once (when present), **one set
  at a time** (R-TRK-15), a feedback field below it.
- R-TRK-3: Reps label starting at the stored reps (the target for a set not
  yet stored) with − / + buttons; minimum 0; a change is kept on screen until
  the set is completed (R-TRK-10); read-only once it is. Directly below the
  reps, centred on them between the − and + buttons, the exercise's RIR target
  as `"RIR <n>"` (R-DB-RIR), the same on every set, open or completed; display
  only, nothing about it is recorded.
- Weight per set: R-TRK-4/5/6 (§3.4). Rest timers: R-TRK-7/8/10/11/12 (§3.3),
  displayed per R-CMP-TIMER.
- R-TRK-13 (feedback): shows the session's feedback (prefilled at start);
  edits are recorded when editing ends (focus lost, Enter, which ends the
  edit instead of adding a line break, or the keyboard closed while the
  field is focused) and again on Complete (the field may still be
  focused); a clear button empties it and records empty; an
  untouched prefill stays recorded as-is. Once every timer of the exercise
  is consumed (done, ringing or skipped: every set recorded) the field is
  view-only, in the secondary text colour, with no clear button; text typed
  until then is recorded at that moment. Resuming a session with a fully
  recorded exercise shows its field view-only. Un-recording one of its sets
  (R-TRK-8) makes it editable again, with its clear button, until every
  timer is consumed again, when the text it holds is recorded again.
  Corrections go through Replay (R-SESS-4).
- R-TRK-14 (complete): a bottom Complete button. If any set is not stored,
  ask `"Complete workout?"` first, stating how many (`"N sets haven't been
  recorded. They are saved with 0 reps."`); cancelling changes nothing.
  Weights are not checked. On completion → R-SES-COMPLETE with the weight
  each unstored set shows (its seed when untouched, else 0), so those sets
  are stored with 0 reps, and the user leaves the tracking screen. A set
  whose timer is idle or still running is unstored: it is counted and stored
  with 0 reps, as a skipped set (R-SESS-2 shows it as `"Skipped"`).
- R-TRK-15 (set carousel): each card shows a header `"Set k / n"` (the shown
  set and the exercise's set count) with a previous and a next arrow, then
  that set's reps, weight slider and rest timer; no other set's controls.
  The card opens on its first set not completed, or on its last set when all
  are. The previous arrow is disabled on set 1, the next on the last set; an
  arrow shows the neighbouring set with a horizontal slide (forward from the
  right, back from the left). Changing the shown set changes no timer, value
  or other card; a set stepped to ahead of an earlier open set of the same
  exercise keeps its timer locked (R-TRK-8) and stays editable. When a
  set's timer reaches zero and rings, its card shows that set, sliding to
  it from whichever set it showed, so its Stop button is always visible.
  When a set's timer is skipped or done (the alarm stopped, once its
  hourglass has wound down (R-TRK-11); ended early in its final countdown;
  or ended while the screen was away) its card slides to the set after it, whichever
  set the card was showing (one the user stepped to included); on the last
  set it shows that last set. It never slides on while the timer runs or
  rings.
- R-TRK-16 (follow the exercise): when a timer reaches zero and rings, the
  screen brings that timer's exercise into view. When a card slides on after
  a skipped or stopped timer (R-TRK-15) it brings an exercise into view: the
  same exercise, unless the consumed set was its last; then the next exercise in plan order with at
  least one unconsumed timer, or the exercise itself when no later one has
  any (earlier exercises are never chosen). When that is a different
  exercise, its card also slides to its first set with an unconsumed timer,
  whichever set it showed. On opening or returning to the
  screen it brings into view the first exercise with an unconsumed timer
  (none when all are consumed). Bringing a card into view scrolls only when
  it is not fully visible in the scrolling area: animated, centring it, a
  card taller than the area aligned to its top, within the content's bounds.
- R-TRK-17 (keyboard): the typed weight field and the feedback fields stay
  above the keyboard per R-KBD-1, the last card's included; the Complete
  footer may be covered.

### 4.6 Progress — calendar [built]

- R-PROG-1: Date picker defaulting to today, and a month calendar of the
  selected month (R-CMP-CALENDAR).
- R-PROG-2: Days with ≥ 1 **completed** session (R-SES-DAY) are highlighted
  and tappable. A day with exactly one is filled with that session's plan
  chain colour (R-PLAN-COLOR), its day number dark (the palette is light); a
  day with two or more keeps the Accent fill and a white day number, even
  when they belong to the same chain. Tapping a day with exactly one session opens that session's
  detail; with two or more, the day screen. Other days are inert.
- R-PROG-3: The shared Resume card (R-CMP-RESUME) is shown while a session is
  in progress. After Complete/Discard from its hold dialog the card goes away
  and the highlighted days are current.

### 4.7 Day [built]

Only completed sessions count and are listed.

- R-DAY-1: Exactly one session that day → open its detail directly.
- R-DAY-2: Two or more → one card each with workout title, `"Started at HH:MM"` and
  `"Duration N min"` (N ≥ 1, rounded; no `"≈"`, it is
  recorded); tap → its detail, in place of the day screen: Back returns to the
  calendar.
- R-DAY-3: Long-press a card → confirm → R-SES-DELETE; the list reloads in
  place (an empty day shows "No sessions on this day").
- R-DAY-4: The shared Resume card is shown; after Complete/Discard from it
  the list reloads in place.
- R-DAY-5: Losing focus for any reason (a session opened, a tab switch, a
  screen opened over the tabs) removes the day screen, so returning to
  Progress shows the calendar. The long-press delete keeps it open.

### 4.8 Session detail [built]

Reachable for completed sessions, and for the session in progress only
through Edit in the Resume-card hold choice (R-HOME-7, R-PROG-2b). For the
session in progress the screen differs as R-SESS-2/3/4/6/7 state: only the
start is editable, Graphs shows a placeholder, there is no Delete, and the
header says `"In progress"`.

- R-SESS-1: Two tabs, Replay and Graphs, switched by tapping the tab bar or
  swiping horizontally on the content (except a swipe that starts in the
  plot area of a graph that is not dense, R-CMP-GRAPH-9/13); pages slide. Both tabs stay mounted, so an
  unsaved Replay edit survives switching.
- R-SESS-2 (Replay): exercises in plan order with the recorded reps and
  weight per set (`"<w> kg"`, up to 3 decimals, `"0 kg"` for 0) and, at the
  bottom of the card, the feedback (nothing when empty). A set with 0 reps
  is a skipped set: read-only it reads `"Set k · Skipped"`, no reps and no
  weight; Edit still shows its reps (0) and weight fields. Edit makes set reps,
  set weight (labelled kg), feedback and the session's start and end editable;
  saving writes them (R-SES-RECORD). The start and end are two fields,
  `"Started"` and `"Ended"`, each showing its date and its time as two values
  in the accent colour (as they are tappable), prefilled in local time and
  changed only through a date picker (tap the date) or a time picker (tap the
  time), no typing. The pickers are the app's own dialog-style modals, the
  same on every platform: the date picker has a month/year stepper over a
  month grid with the picked day an accent circle (always six rows tall, so
  the dialog never changes size); the time picker has an hour
  (00-23) and a minute (00-59) stepper, each ±1 and wrapping, the minute never
  carrying into the hour. Done reports the pick, which keeps the other half of
  the value; Cancel or a tap outside changes nothing. Any day can be picked,
  future ones included (R-SESS-4 blocks saving an end in the future). The
  session in progress has only `"Started"`: its end is not editable and stays
  empty until it is completed (R-SES-RECORD). After saving, the header date, the Progress calendar, the day
  screen and Graphs follow the new start, and the open session stays open.
- R-SESS-3 (Graphs): for the session in progress, the tab stays (tap and
  swipe as usual) but shows only `"Graphs are available once the session is
  complete"`: no graph and no choice control. Otherwise: one graph per exercise of the session (R-CMP-GRAPH) in a
  scrollable list, fed by R-SES-HISTORY. Above the list, three choice
  controls apply to every graph: `"Exercise match"` (`"Strict"`,
  `"Flexible"`), `"Period"` (the budget: `"1 mo"`, `"2 mo"`, `"3 mo"`,
  `"6 mo"`, `"12 mo"`) and `"Minimum cut"` (`"7 d"`, `"14 d"`, `"30 d"`,
  `"60 d"`).
  - Budget: **6 months whenever the screen opens** (not remembered). It is
    the width of every graph's window.
  - Window, **one per graph**, computed from the opened session and the
    budget, and not moved by the exercise match, the minimum cut or any
    other graph:
    exactly the budget wide (calendar months, day of month clamped, e.g.
    31 Aug → 28/29 Feb), it ends on the local day of the exercise's latest
    completed session started after the opened session and at most half the
    budget after it (R-SES-LATEST-IN-WINDOW, the midpoint of the session and
    the budget after it), or on the opened session's own day when there is
    none, so it always contains the opened session's day. A graph plots only
    sessions that started inside its window (local days, both included,
    R-SES-HISTORY); its axis and first/last dates come from those sessions
    only.
  - Minimum cut: **14 days whenever the screen opens** (not remembered). It
    is the shortest pause a graph can cut (R-CMP-GRAPH-11).
  - Exercise match: **Strict whenever the screen opens** (not remembered).
    An exercise's settings are its sets, reps, RIR target and rest in the
    plan version a session was tracked on; the reference is the opened
    session's own plan exercise row (an exercise held twice has two). Strict
    plots, from every version of the chain, only the sets recorded with all
    four settings equal to the reference; Flexible plots every session of
    the exercise in the chain, one point per session from all its sets (a
    session mixing settings does not match). The plan version itself no
    longer matters; history never crosses chains.
  - Settings line, under each exercise's name, also when the card shows a
    message: `"3 sets · 8 reps · RIR 2 · rest 60 s"` (the words of R-VIEW-1),
    the opened session's settings while nothing is selected, the selected
    session's while its tooltips are open, each value that differs from the
    opened session's in bold accent. A dense graph keeps the opened
    session's.
  - Entry per exercise, instead of a graph: no sets in the chain at all
    (R-SES-HAS-HISTORY) → `"No recorded weights yet"`, whatever the match
    and the window; otherwise nothing plotted in Strict → `"No recorded
    weights with these settings in this period"`, in Flexible → `"No
    recorded weights in this period"`; exactly one session plotted → `"Not
    enough data"`. Two or more sessions plotted → the graph.
  - Changing the budget, the minimum cut or the exercise match closes every graph's
    tooltips, and none of them changes another's value. Tapping the list
    outside every card closes every graph's tooltips.
  - Built late: opening a session does not build Graphs while the screen is
    still sliding in, unless the Graphs tab is chosen first (then at once).
    It is built as soon as the screen has arrived (or shortly after, when a
    link opens it with no slide) and then stays built, so choosing or
    swiping to the tab afterwards never shows an empty page.
- R-SESS-4 (editing): Edit, Save and Cancel are icon actions in the app bar
  (labelled `"Edit"`, `"Save"`, `"Cancel"`; Save and Cancel replace Edit and
  Delete while editing). In Edit mode, Save validates reps (integer ≥ 0) and
  weight (number ≥ 0) and writes only changed values; a blank or invalid
  value blocks saving with a message; Cancel discards the draft. An edited
  end before the start, or after now, blocks saving: no date and no other edit
  is written, Edit mode stays open, and a toast (R-CMP-TOAST) gives the reason:
  `"A session cannot end before it started."` or `"The end cannot be in the
  future."`. For the session in progress, an edited start after now blocks
  saving the same way, with `"The start cannot be in the future."`.
  Completion state never changes, and a date the user did not change stays
  exactly as stored.
- R-SESS-5: The workout title is tappable (accent colour, like every tappable
  title or name) → the view screen of
  the session's own plan version, active or archived (where an archived one
  can be reactivated, R-VIEW-3). Back returns to the session.
- R-SESS-6 (delete): while Replay is read-only, a `"Delete"` icon action in
  the app bar, in the destructive colour, sits left of Edit (hidden in edit
  mode and on the Graphs tab). Tap → confirm
  `"Delete this session?"` (`"<title>" and its recorded data will be
  removed."`, destructive `"Delete"`) → R-SES-DELETE → the Progress calendar
  is shown, also when opened from a day screen (which is closed too).
  Cancel changes nothing; a failed delete shows its error and stays. The
  session in progress has no Delete: Edit stands alone, and discarding stays
  in the Resume-card hold choice (R-HOME-7).
- R-SESS-7 (header): under the title, one line `"<date> · <start time> ·
  <duration>"` in the device's local timezone (R-DB-TIME), e.g. `"Thu 29 Oct
  2026 · 14:32 · 45 min"`: the start time and the duration (end − start,
  whole minutes, at least 1) in the same formats as the day screen's cards
  (R-DAY-2). After a Replay date edit (R-SESS-4) it shows the saved values.
  The session in progress shows `"In progress"` in place of the duration,
  e.g. `"Thu 12 Nov 2026 · 18:05 · In progress"`.

---

## 5. Components

### 5.1 R-CMP-RESUME — Resume card [built]

- R-HOME-8 (behaviour): While a session is in progress, one compact `"Resume"`
  card is pinned directly above the tab bar, separated from the content by a
  divider. It is a single element shared by every screen inside the tabs
  (Workouts home, Progress calendar, nested tab screens such as the day
  screen) and stays still when tabs switch. It is not shown on screens pushed
  over the tabs. It is visually distinct from plan cards and never hides,
  replaces or alters the tracked plan's card.
- Content: the plan title and `"Started today at <HH:MM>"` or
  `"Started <day> <short month>, <HH:MM>"` (year appended when not the
  current year).
- Tap → open the tracking screen. Hold → the in-progress choice (R-HOME-7),
  with Edit (the session detail of the session in progress).
- Absent when no session is in progress; refreshed when the tabs regain focus
  and after Complete/Discard, on every tab screen at once.

### 5.2 R-CMP-TIMER — Rest timer row [built]

- R-TRK-9: A bar that fills left to right while running (empty when idle) and
  the remaining time as `m:ss`. While running, the bar's fill is at every
  moment the real time elapsed over the rest time, the time the device slept
  or the app or screen was away included, so it always agrees with the label. Controls are icons with accessibility labels.
  Idle: a skip button (double right chevron, `"Skip rest timer"`) and a start
  button (timer icon, `"Start rest timer"`), disabled per R-TRK-8. Holding
  Skip for half a second skips with 0 reps (R-TRK-8); it has the hint `"Hold to
  skip the set with 0 reps"` and the accessibility action `"Skip set with 0
  reps"`, and a firm haptic pulse confirms the hold as soon as it is
  recognised (none on a refused hold; a device without haptics still skips). Running: a
  round hourglass badge labelled `"Resting"`, the hourglass turning 180° at a
  time with a heavy ease in and out; holding the badge for half a second resets
  the timer to idle (R-TRK-8, nothing written; it is a button with the hint
  `"Hold to reset the rest timer"` and the accessibility action `"Reset rest
  timer"`). Before the final countdown (R-TRK-8) a tap does nothing; during
  it a tap ends the rest, the hint becomes `"Tap to end the rest, hold to
  reset"` and an accessibility action `"End rest"` is added, and the bar's
  fill and the badge fade smoothly from Accent to Alert red, proportionally
  to the time elapsed in it, reaching full red at zero. Ringing: full red
  bar and the same turning hourglass on a red badge, a button labelled
  `"Stop alarm"` (no separate stop icon); a tap stops the alarm (R-TRK-11).
  Once stopped the hourglass finishes the half turn it is in, on its red
  badge, not interactive, then the done check replaces it. The done or
  skipped badge of an exercise's last stored set (R-TRK-8) is a button:
  holding it for half a second un-records the set; it has the hint `"Hold to
  remove the set"` and the accessibility action `"Remove set"`; a tap does
  nothing, and other finished badges are plain images. Both holds on a
  badge (the reset and the un-record) are confirmed by a firm haptic pulse
  as soon as the hold is recognised, never on a hold that is not allowed; a
  device without haptics still acts. The pulse is clearly felt mid-workout:
  on Android a short buzz (about 60 ms) of the vibration motor at its
  default strength, as strong as a notification, not the soft system
  long-press tick; on iOS a heavy impact. Every rest-timer hold (the
  reset, the skip with 0 reps, the un-record) is recognised after half a
  second with the finger still in place, and then pulses and takes effect at
  once, while the finger is still down. Moving the finger about 10 dp or more,
  off the control or into a scroll before then abandons the hold, with no
  pulse; a shorter press is a tap. Lifting the finger after a hold does
  nothing: no tap, and no press on a control that appeared under it. A
  recognised hold cannot be undone by moving away. After any hold, the next
  tap or hold on any control of the screen works as usual. Accessibility
  actions act at once. Done: full green bar and a check badge labelled `"Done"`.
  Skipped: full green bar and a double-chevron-with-check badge labelled
  `"Skipped"`.

### 5.3 R-CMP-SLIDER — Weight slider and label [built]

- Behaviour defined by R-TRK-4/5/6; the live value follows the thumb while
  sliding and the label is tappable to type a value.
- The weight label is set larger and bolder than the reps label (the
  `figure` type), the same in the editable and read-only states, and a
  weight with 3 decimals (`"102.125"`) fits on one line.
- The thumb's touch target is larger than the platform default, so a drag
  pressed slightly off the visible thumb still starts.
- While read-only, the thumb and filled track are drawn in the secondary text
  colour (Accent while editable); the thumb keeps its size and position.
- The track is 6 dp thick with rounded ends. Its filled part runs from the
  track's start to the thumb's centre, following the value shown (live while
  sliding); the rest of the track is a fainter track colour. The thumb's
  size, its position for a weight and the drag are unchanged.

### 5.4 R-CMP-DIALOG — In-app dialog [built]

- Behaviour defined by R-NAV-4; dialogs queue, and a dialog opened by a
  button replaces the current one.

### 5.4a R-CMP-TOAST — Toast [built]

- A short message over the screen in the theme's colours (light and dark),
  with no backdrop: the screen stays usable. It disappears by itself after a
  few seconds, and showing another replaces it. Used for the date reasons of
  R-SESS-4; other validation errors stay dialogs.

### 5.5 R-CMP-FORM — Plan form [built]

- Behaviour defined by R-CREATE-1..3 and R-EDIT-1: title, exercise rows,
  add/remove, drag reorder, save. The form MAY pre-check input (e.g. at least
  one exercise) but the service remains the authority (R-LAYER-2).

### 5.6 R-CMP-CALENDAR — Month calendar and picker [built]

- A month/year picker (step month, step year independently, return to the
  current month in one control) above a week grid of day circles, weeks
  starting Monday, today marked, completed-session days highlighted
  (R-PROG-2): a single-session day in its chain's colour (white day number),
  others Accent. The date-picker dialog's calendar has no chain colours. It reflects sessions recorded or deleted elsewhere whenever
  the tab is shown again.

### 5.7 R-CMP-PAGER — Swipe pager and tab bar [built]

- Two pages switched by a top tab bar or horizontal swipe, sliding; vertical
  drags fall through to the page's own scrolling; all pages stay mounted.

### 5.8 R-CMP-GRAPH — Progress graph [built]

- R-CMP-GRAPH-1 (data): x = session start time (R-CMP-GRAPH-10), oldest
  first, first and last plotted date labelled (whatever the chosen period).
  Per session two points: **blue** the average weight of its sets weighted
  by reps (Σ weight × reps / Σ reps; 0 weights count) and **red** the
  heaviest weight of its sets. A legend names only "Average" (blue)
  and "Heaviest" (red). Every completed session of the exercise across the
  whole chain that started inside the graph's window (R-SESS-3) is plotted,
  including sessions newer than the opened one. A graph has at least two
  sessions: with one, its entry shows `"Not enough data"` instead (R-SESS-3).
- R-CMP-GRAPH-2 (lines): a segment is **solid** only when both its sessions
  match the opened session's exercise settings (R-SESS-3), whichever plan
  version they belong to, otherwise **dotted**; so Strict is all solid. A
  dot of a session that does not match is hollow.
- R-CMP-GRAPH-3 (axis): the weight axis starts at the **largest multiple of
  5 kg strictly below** the lowest plotted average, never below 0 kg (62 → 60,
  60 → 55, 5, 3 or 0 → 0), which is the baseline; nothing is drawn below it.
  It tops out at the **smallest multiple of 5 kg strictly above** the heaviest
  plotted weight (53.75 → 55, 50 → 55, all zero → 5), labelled only at its
  start, half and top; no guide line besides the baseline. An all-zero
  exercise still draws, on the baseline.
- R-CMP-GRAPH-4 (dots): only the opened session is drawn as dots (bigger, in
  their line's colour, no vertical line), on every graph that has a point for
  it; none when it recorded no sets of that exercise. Other sessions get no
  dot, except the selected session's two dots while its tooltips are open
  (never in a dense graph, R-CMP-GRAPH-13).
- R-CMP-GRAPH-5 (coincident points): a session's red point is lifted slightly
  above its true position only when it would otherwise visually coincide with
  its blue point; otherwise it is at its true position.
- R-CMP-GRAPH-6 (plot area): the rectangle in which points can be plotted
  (from the weight labels to the right end of the baseline, from the top of
  the axis down to the baseline) is the graph's only touch target.
- R-CMP-GRAPH-7 (selection): in a graph that is not dense, tapping anywhere
  in the plot area selects the session horizontally nearest to the tap
  (height and line are ignored; the more recent one on an exact tie) and
  opens **both** its tooltips, with series ("Heaviest" / "Average") and exact
  weight in kg: heaviest right above its red point, average right below its
  blue point. They are **stacked** ("Heaviest" above "Average") instead when
  the points are close together or the separate boxes would overlap or cover
  the other dot. Tooltips stay entirely inside the plot area, switching side
  or pinning inside it when needed.
- R-CMP-GRAPH-8 (closing and per-graph state): tooltips are per graph, several
  graphs may have theirs open at once. A graph's close on tapping its plot
  area again nearest to the selected session, or its card outside the plot
  area (title, legend, axis labels); tapping nearest to another session moves
  them there.
- R-CMP-GRAPH-9 (drag): in a graph that is not dense, a horizontal drag
  starting anywhere in its plot area selects the session nearest to the finger
  and opens its tooltips, whether or not any were open and wherever it started,
  then moves the selection with the finger (always the nearest session) and it
  stays where the drag ends.
  Vertical drags scroll the list. A horizontal swipe that starts in the plot
  area of a graph that is not dense never switches tabs (R-SESS-1); one
  starting elsewhere (including a graph's axis labels, the period controls,
  or a dense graph's plot area) does.
- R-CMP-GRAPH-10 (time axis): the x axis is **linear in session start
  time**, oldest at the left end of the plot area, newest at the right end,
  except where a pause is cut (R-CMP-GRAPH-11). Sessions that all started at
  the same instant sit in the middle.
- R-CMP-GRAPH-11 (cuts): gaps between consecutive plotted sessions are
  measured in days; the **typical gap** is their median. A
  gap longer than **max(minimum cut, 4 × typical)** (the minimum cut is the
  user's choice, 14 days by default, R-SESS-3) is a cut: drawn one typical
  gap wide, with a vertical dotted gray line across the plot area in its
  middle, under the lines; both lines still join the sessions on either
  side (solid/dotted per R-CMP-GRAPH-2). Cuts are computed on the sessions
  actually plotted (after the window and the exercise match, R-SESS-3), so three
  sessions or fewer never have one, and a dense graph has none.
- R-CMP-GRAPH-12 (selected date): while a session's tooltips are open, its
  start date is shown in the same format as the first and last date labels
  (local calendar day) on the
  x axis, centred under the session but kept inside the plot area's width,
  joined by a vertical line to the higher of its two points; the line is
  drawn under the tooltips. A first or last date label it would overlap is
  hidden while it is shown, and comes back when the tooltips close.
- R-CMP-GRAPH-13 (dense): a graph plotting **more than 40 sessions** is
  dense, decided per graph from the sessions actually plotted. It draws only
  the weight axis, the legend, the first and last date labels, both lines at
  their chronological positions with no cuts, the opened session's dots, and
  the caption `"More than 40 sessions: choose a shorter period for details"`. It has
  no tooltips, no selection and no touch handling: taps do nothing,
  horizontal swipes switch tabs, vertical drags scroll the list. Exactly 40
  sessions is a normal graph.
