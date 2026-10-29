# Tasks

## 1. Logger

- [ ] 1.1 Create `src/utils/log.ts` per design.md:
  - `log.debug|info|warn|error(area, message)` and `traced(area, name, fn)`, with types preserved.
  - Configuration read once from `__DEV__`, `process.env.EXPO_PUBLIC_LOG_LEVEL` and `process.env.EXPO_PUBLIC_LOG_AREAS`, using dot access and falling back to the defaults on unknown values.
  - Pass-through when disabled; the frame stack with lazy headers; value summarising; `performance.now()` timing; everything through `console.log`.
  - A doc comment listing the variables, the reload note, and the rule that public service functions and UI handlers must be wrapped.

  Verify: `npx tsc --noEmit` passes
- [ ] 1.2 Add R-LAYER-4 to `guidelines/SPEC-LLM.md`: public service functions and UI action handlers are wrapped with `traced`; development-only logging; `EXPO_PUBLIC_LOG_LEVEL` / `EXPO_PUBLIC_LOG_AREAS`. Add a matching one-line note to the layering part of `guidelines/SPEC.md` (find it with `grep -n -i "layer" guidelines/SPEC.md`). Verify: `grep -n "R-LAYER-4" guidelines/SPEC-LLM.md` shows the rule

## 2. Service level

- [ ] 2.1 In `src/services/workout.ts`, wrap the 8 public functions (`createPlan`, `modifyPlan`, `deletePlan`, `runDeferredHardDelete`, `reactivatePlan`, `getActivePlans`, `getEstimatedDuration`, `getPlanDetail`). Use the form `export const x = traced("svc", "workout.x", function x(…) { … });`, keeping the JSDoc and bodies unchanged. Verify: `npx tsc --noEmit` passes and `git diff` shows only declaration and closing lines changed in that file
- [ ] 2.2 In `src/services/tracking.ts`, wrap the 14 public functions from the SPEC-LLM §6.1 table the same way, leaving `sliderRange` and private helpers unwrapped. Verify: `npx tsc --noEmit` and `npx expo lint` pass, and `grep -c 'traced("svc"' src/services/*.ts` totals 22

## 3. UI level

- [ ] 3.1 In `attempt` (`src/components/dialog.tsx`), log the failure with `log.warn("ui", …)` (title and message) before showing the dialog. Verify: `npx tsc --noEmit` passes
- [ ] 3.2 In `src/hooks/use-tracking-session.ts`:
  - Wrap `load`, `handleRepsChange`, `handleWeightChange`, `handleTimerStart`, `handleTimerSkip`, `commitFeedback`, `clearFeedback`, `handleComplete` and `finish` with `traced("ui", "tracking.<action>", …)`.
  - Add `log.info` inside `finishExpired` (only when timers expired) and inside `stopRinging` (only when it silences).
  - Leave `setFeedbackText` and the tick unlogged, and keep dependency arrays unchanged.

  Verify: `npx tsc --noEmit` and `npx expo lint` pass
- [ ] 3.3 In `src/hooks/use-in-progress-session.tsx`, wrap the provider's `load` and `refresh`. Verify: `npx tsc --noEmit` passes
- [ ] 3.4 Wrap the user-action callbacks and focus loads in the screens:
  - `(tabs)/workouts/index.tsx`, `(tabs)/progress/index.tsx`, `(tabs)/progress/day/[date].tsx`
  - `workouts/view/[programId].tsx`, `progress/session/[sessionId].tsx`

  Also wrap the actions in `src/components/plan-form.tsx` (submit), `in-progress-choice.ts` (Resume / Complete / Discard) and `replay-view.tsx` (save). Name each `<screen>.<action>`. Verify: `npx tsc --noEmit` and `npx expo lint` pass

## 4. Verification

- [ ] 4.1 Run the app in development and check each scenario of `diagnostic-logging` in the Metro console:
  - Tapping a plan card shows the UI action and then the nested service calls.
  - Skipping a timer shows the skip, then `updateSet`.
  - A running timer logs nothing until it expires.
  - Starting a second session shows the service warning and the `attempt` warning.
  - `getActivePlans` shows its nested `getEstimatedDuration` calls.
  - With `EXPO_PUBLIC_LOG_AREAS=ui` and then `EXPO_PUBLIC_LOG_LEVEL=warn` in `.env.local` and a full reload, only the expected entries show.

  Verify: each scenario holds
- [ ] 4.2 Check that a release build is silent, using `npx expo start --no-dev --minify` or a preview build: performing actions writes no logger output. Verify: the console shows no `[svc]` or `[ui]` lines
