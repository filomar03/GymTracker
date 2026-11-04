# Proposal

## Why

Each exercise card on the tracking screen lists every set one under another, each with reps, a slider and a rest timer, so a workout of several exercises makes a very long screen to scroll while resting between sets. Only one set is ever being performed at a time, and finished sets are rarely corrected.

## What Changes

- Each exercise card shows **one set at a time**: a header "Set k / n" at the top of the card with a previous and a next arrow, then that set's reps, weight slider and rest timer. The card starts on the first set not yet completed (set 1 on a fresh session).
- The arrows move between sets; the previous arrow is disabled on set 1 and the next arrow on the last set. A change of set is a horizontal carousel transition (animated) inside the card.
- When a set's rest timer finishes (the alarm is stopped, or it ended while the app was away) or is skipped, the card advances by itself to the next set with the same animation; on the last set it stays.
- **A completed set is read-only on this screen**: reps and weight (−/+ buttons, slider, typed weight) are shown but cannot be changed. A set counts as completed from the moment its timer reaches zero (ringing), finishes or is skipped, as already defined. Sets still open (idle or running) stay editable, including a future set the user steps ahead to.
- **Sets are written to the database only when their rest timer is consumed** (reaches zero or is skipped), strictly in order. Starting a session no longer creates set rows; a session's recorded sets are exactly the sets whose timers were consumed, so progress is stored data. Reps and weight changes on an open set live on screen until then.
- **Resume comes from the database**: the shown set of each exercise is the first one with no recorded row, and sets with a row count as completed (timer done), even after an app restart or without ever using timers. This replaces the "timers reset on restart" limitation.
- **Complete workout** (tracking screen, or the home Resume/Complete choice) writes every still-unrecorded set, in order, with **0 reps** and its current weight (the weight shown on screen, else its seed, else 0): a shorthand to end a session early. Unrecorded sets are therefore always the trailing ones, never in the middle.
- The feedback field stays below the carousel, unchanged. The Complete button, timer rules, seeding, cascade and slider rules are unchanged.
- **BREAKING (behavior)**: "sets stay editable after completion" (R-TRK-10, R-SES-RECORD on this screen) no longer holds on the tracking screen; corrections after the fact go through Replay (R-SESS-4).
- Specs: SPEC-LLM-v2.md R-TRK-2, R-TRK-3, R-TRK-10 and a new R-TRK rule for the set carousel.
- No schema change. The service layer changes: starting a session creates no sets, a new ordered "record set" write inserts a set, and completing a session fills the missing sets.

## Capabilities

### New Capabilities

### Modified Capabilities
- `session-tracking`: exercise block shows one set at a time with navigation arrows and auto-advance; completed sets are read-only; sets are written when their timer is consumed; Resume derives progress from recorded sets; Complete fills the remaining sets with 0 reps.
- `service-layer`: starting a session creates no set rows; ordered insertion of a set when its timer is consumed; completing a session fills the unrecorded sets with 0 reps; the tracking state reports recorded sets.

## Impact

- `src/components/tracking-exercise.tsx` (carousel, header, arrows, read-only flag), `src/components/tracking-set-row.tsx` (read-only mode), possibly a new `src/components/set-carousel.tsx`; `src/app/workouts/tracking/[planId].tsx` (pass per-set completion, current-set logic) and `src/utils/tracking-timers.ts` (a pure "first open set" / "is completed" helper).
- Tests: `__tests__/screens/tracking-values.test.tsx`, `tracking-timers.test.tsx`, component tests, catalogue entries; the existing "completed sets stay editable" test becomes a read-only test.
- `src/services/tracking.ts`, `src/services/types.ts`, `src/hooks/use-tracking-session.ts` (insert on timer consumption, timers rebuilt from recorded sets, pending values in memory), home Resume/Complete path.
- `guidelines/SPEC-LLM-v2.md` (R-SES-START, R-DB-WEIGHT, R-SES-RECORD, R-SES-COMPLETE, R-TRK-10/12/14, R-HOME-7 completion); `guidelines/db_schema` unchanged.
- Existing in-progress sessions created by the old version already hold every set row and will read as fully completed; Complete or Discard them.
