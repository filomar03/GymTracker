# Tasks

## 1. Extract pure timer helpers

- [x] 1.1 Create `src/utils/tracking-timers.ts` with the types and pure helpers (and `timerCache`) moved verbatim from the screen, and import them back in the screen. Verify: `npx tsc --noEmit` and `npx expo lint` pass, and the screen file no longer defines any of them.
- [x] 1.2 Manual check of the unchanged behaviour: start a session, run a timer to zero (rings, then Stop), skip a timer, edit reps/weight, leave and resume (countdowns kept). Verify: all behave as before the change.

## 2. Extract the tracking hook

- [x] 2.1 Create `src/hooks/use-tracking-session.ts` containing the state, refs, effects and handlers moved unchanged (same dependency arrays and effect order), taking `planId` and returning what the view renders. Verify: typecheck and lint pass; the diff reads as a move.
- [x] 2.2 Reduce `src/app/workouts/tracking/[programId].tsx` to the route param read, the hook call and the render. Verify: the file is roughly 100-150 lines and `npx tsc --noEmit` / `npx expo lint` pass.
- [x] 2.3 Repeat the manual check from 1.2 and additionally: Complete with unfinished timers (confirm dialog), Complete with none, feedback edit and clear, app backgrounding stops the alarm, volume-down stops it on Android. Verify: all behave as before the change.
