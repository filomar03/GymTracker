# Design

## Context

`TrackingExercise` renders every set (`TrackingSetRow` + `RestTimer`) in a column. Timer state (`idle | running | ringing | done | skipped`, per exercise and set) lives in `useTrackingSession` and the helpers of `src/utils/tracking-timers.ts` (`canActOn`, `isOver`); the tracking screen derives each set's timer props from it. `ringing` already counts as completed (R-TRK-10), and R-TRK-8/R-TRK-12 order and reset timers. Screen-only state is allowed in the screen (R-LAYER-3). `react-native-reanimated` 4 and `react-native-gesture-handler` are installed; `SwipePager` exists for tabs. The weight slider is a native control that wants horizontal drags.

## Goals / Non-Goals

**Goals:**
- One visible set per exercise card, arrows, "Set k / n" header, animated slide, auto-advance, read-only completed sets.

**Goals (data):**
- Stored sets = consumed timers, strictly sequential; progress and resume come from the database; Complete fills the rest with 0 reps.

**Non-Goals:**
- No swipe gesture between sets (it would fight the weight slider); arrows only.
- No change to timer rules or the schema.
- No way to correct a completed set on this screen (Replay does that).

## Decisions

- **Current set is screen state per exercise** (`shownSet[e]`), kept in the tracking screen or a small hook, initialised to the first set that is not completed (via a pure helper in `tracking-timers.ts`, `firstOpenSet(timers[e])`, returning the last index when all are over) once the session is loaded. The initial value derives from stored sets (see below), so a restart reopens at the right place.
- **Completed = `done | skipped | ringing`.** A pure `isCompleted(timer)` helper (ringing included) gates editing, so the read-only state starts exactly when the values are recorded (R-TRK-10).
- **Auto-advance** is an effect on timer transitions: when the timer of the *shown* set goes from running/idle to `skipped` or `done` (not `ringing`), advance by one unless last. If the user is on another set, nothing moves. Alternative: advance on `ringing`: rejected, the user asked the move to happen once the alarm is stopped or the timer skipped.
- **Read-only** via a `readOnly` prop on `TrackingSetRow`: −/+ and typed-weight label disabled, the slider `disabled`; values shown as recorded. Alternative: hide the controls: rejected, the recorded values should stay readable.
- **Carousel**: a small `SetCarousel` component wrapping the set row and its timer in one slide. A reanimated shared value drives a horizontal translate + opacity: slide the old set out, swap content, slide the new one in from the side matching the direction (next from the right, previous from the left); ~250 ms like `SwipePager`. Only the shown set is mounted, so the card height stays that of one set. Alternative: keep all sets mounted in a clipped row: rejected, mounts n native sliders per exercise and the card would size to the tallest.
- **State remains in props.** `TrackingExercise` still gets all `sets`, plus `shownSet`/`onShownSetChange` (or owns the index with the screen telling it when to advance); the screen passes `readOnly` per set from the timers. The weight cascade (R-TRK-5) and slider ranges still update sets that are not shown.
- **Accessibility/testing**: arrows labelled "Previous set" / "Next set", header text "Set k / n", so tests can query them without waiting on animation (tests mock reanimated as elsewhere).

- **Sets are inserted, not seeded (extends the above).** `startSession` stops creating `SessionSet` rows. A new `recordSet(sessionId, position, setIdx, reps, weight)` inserts a row and checks order: all earlier sets (same exercise, then earlier exercises, per `WorkoutExercise.position`) exist. `updateSet` stays for Replay edits of stored sets. `completeSession(sessionId, weights?)` inserts the missing sets in order with 0 reps and `weights?.[position][setIdx] ?? seed ?? 0`, then ends the session, in one transaction; the home path calls it without weights. Alternative: have the screen call `recordSet` for each missing set then `completeSession`: rejected, two calls would not be atomic and the home path would duplicate the logic.
- **Tracking state carries `stored`.** `TrackingSet` gains `stored: boolean` (and stored reps/weight when true); unstored sets carry seed and target reps. `getTrackingState` reads the session's rows instead of assuming all exist.
- **Timers are rebuilt from stored sets.** On load, a stored set gets a `done` timer and the rest `idle`; the existing `canActOn` ordering then makes the first unstored set startable and removes the dependence on in-memory timers for progress. Only the running/ringing state stays in memory (a timer running at the moment of a kill is simply idle again and its set unstored). `firstOpenSet` thus reads stored state (and, live, the timers).
- **Pending values live in the hook.** `useTrackingSession` keeps `{reps, weight}` for unstored sets (initialised from target reps and seed); reps/weight/cascade edits update this state only; the write happens in `handleTimerSkip` and when a timer reaches zero (the same moment R-TRK-10 already records). The weight cascade (R-TRK-5) now just updates pending weights of unstored sets.
- **Values of a running set survive leaving the screen.** The hook's pending values are lost when the screen unmounts, but a running timer is not (`timerCache`), so a set whose timer expired while the user was on home would be stored at its seed instead of what it showed. The shown values are cached like the timers (keyed by session); on return they are put back only on unstored sets whose timer is still running. Any other unstored set shows its seed again, as "Edits before the timer are not stored" requires.
- **Early completion.** The Complete prompt counts unstored sets; confirming calls `completeSession` with the pending weights. 0 reps marks "not performed".
- **Legacy sessions.** An in-progress session started by the old version already holds all rows and will show every set completed; Complete or Discard handles it. No data migration.

## Risks / Trade-offs

- [Completed sessions can now hold sets with 0 reps and a seed weight] → checked during apply:
  - Graphs (`getExerciseHistory`, `hasExerciseHistory`, `getLatestExerciseSessionStart`) leave out sets with 0 reps, so a session's average and heaviest weight come from performed sets and an exercise never performed has no history (SH-23). A set the user really recorded with 0 reps is dropped from the graphs too: it lifted nothing.
  - Seeds (`lastWeightsBySet`) still read every set: an unperformed set keeps the seed (or the weight shown) for the next session.
  - Replay shows such sets as stored, "0 reps"; Replay can correct them.
  - Day cards and the home estimate read durations only: an early completion counts with its real, shorter duration.
  - Fewer-than-planned sets only exist while a session is in progress, which every completed-session read already excludes.
- [Edits on an open set are lost if the app is killed mid-set] → accepted by the user; the set reopens at its seed.
- [A typo in the weight cannot be fixed after the timer started ringing/skipped] → by request; Replay edits the session afterwards.
- [Timer ringing set is shown read-only while the user is still looking at it] → matches R-TRK-10, which already records at zero.
- [Animation flakiness in tests] → tests assert on the final state; the slide is a pure presentation effect with a no-animation path in the jest mock.
- [Unmounting the slider on slide loses its live drag] → a slide only happens on arrow press or timer end, never during a drag of the same set.

## Migration Plan

No schema change. Behavior change: sessions no longer pre-create set rows (see Legacy sessions). Rollback: revert; sessions recorded meanwhile have fewer rows, which older code already tolerates in reads.
