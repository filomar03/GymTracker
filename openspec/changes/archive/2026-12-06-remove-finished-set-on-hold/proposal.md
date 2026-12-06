# Proposal

## Why

Once a set's rest timer is skipped or done, the set is stored and read-only (R-TRK-10). A skip tapped by mistake, or a set finished with the wrong reps, can then only be fixed afterwards through Replay. Holding the finished badge should undo it in place. Neither hold (this one, or the existing reset of a running timer) gives any physical feedback, so the user can't tell when the hold has taken effect without looking.

## What Changes

- Holding the Done or Skipped badge of an exercise's **last stored set** for one second un-records that set. Its `SessionSet` row is deleted, its timer goes back to idle, and the set opens again: editable, showing the reps and weight it was stored with. No dialog asks first. The set count doesn't change.
- The hold works only on the latest stored set of the exercise, and only while no later timer of that exercise is running or ringing, so the strict in-order storage (R-SES-RECORD) never gets a gap. Other finished badges, a ringing timer and a tap do nothing.
- The exercise's feedback field becomes editable again if un-recording leaves the exercise with an open set (R-TRK-13). When its last timer is consumed again, the text is recorded again.
- A new service write, `unrecordSet`, deletes the last stored set of an exercise in the session in progress. It refuses a completed session, a set that isn't stored, and a set that isn't the exercise's last stored one, and then writes nothing.
- A haptic pulse when either hold takes effect: un-recording a finished set, and resetting a running timer (R-TRK-9). This adds the `expo-haptics` dependency.
- **BREAKING (spec)**: R-TRK-8 says "a done or skipped timer never restarts", and the `refine-set-tracking` requirement (archived 2026-12-06) says finished badges don't react to holding. Both get relaxed for the last stored set.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: the hold on a running timer's badge (from the archived `refine-set-tracking`) now also covers finished badges, which un-record the last stored set, and both holds give haptic feedback. The feedback field unlocks when its exercise gets an open set again.
- `service-layer`: a new write deletes the last stored set of an exercise in the session in progress.

## Impact

- `src/components/rest-timer.tsx`: the finished badge becomes a hold button with a hint and an accessibility action, when the screen allows it.
- `src/hooks/use-tracking-session.ts`: a new `handleTimerUndo`, haptics in it and in `handleTimerReset`, and the feedback lock tracking a done-to-not-done change.
- `src/services/tracking.ts`: `unrecordSet`.
- `src/components/tracking-exercise.tsx` / `tracking-set-row.tsx`: pass the new handler and the "can undo" flag down.
- New dependency `expo-haptics` (installed with `npx expo install`; it's native, so the dev build has to be rebuilt).
- Docs: `guidelines/SPEC-LLM-v2.md` (R-TRK-8, R-TRK-9, R-TRK-10, R-TRK-13, R-SES-RECORD), `guidelines/test catalog`. The database schema doesn't change (`guidelines/db_schema` stays as it is).
- Tests: service, component and screen tests, plus a Jest mock for `expo-haptics`.
