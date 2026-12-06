# Tasks

## 1. Haptics helper

- [x] 1.1 If `src/utils/haptics.ts` (`holdPulse`) exists, because `remove-finished-set-on-hold` was applied, tick this task. Otherwise:
  - Run `npx expo install expo-haptics`.
  - Add `src/utils/haptics.ts`, `test/mocks/haptics.ts` and the `jest.config.js` mapping, as that change's design decision 6 describes.
  - Add catalogue entry U-39 (or the next free U id) and its test.
  - Mark that change's task 4 as covered here.

  Verify: `npm test -- haptics` passes and `src/utils` coverage stays at 100%.

## 2. Hold on Skip

- [x] 2.1 Forward `onLongPress`, `delayLongPress`, `accessibilityHint`, `accessibilityActions` and `onAccessibilityAction` in `src/components/icon-button.tsx` (design decision 1). Verify: `npx tsc --noEmit`.
- [x] 2.2 Add the optional `onSkipZero` to `src/components/rest-timer.tsx` and wire it to the idle Skip button (design decision 2). Pass `onTimerSkipZero` through `src/components/tracking-exercise.tsx`. Verify: `npx tsc --noEmit`.
- [x] 2.3 Add catalogue entry C-T08, or the next free C-T id (`remove-finished-set-on-hold` takes C-T08), and its test in `__tests__/components/rest-timer-badge.test.tsx`:
  - With `onSkipZero`, a 1000 ms hold on Skip calls it and not `onSkip`.
  - A tap calls only `onSkip`.
  - The "Skip set with 0 reps" action calls `onSkipZero`.
  - The hint is present.
  - A disabled Skip calls neither.

  Verify: the test passes.
- [x] 2.4 Factor `handleTimerSkip` into a shared `skipWith(data, e, i)`, add `handleTimerSkipZero` to `src/hooks/use-tracking-session.ts` (design decision 3), and wire it in `src/app/workouts/tracking/[planId].tsx`. Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 2.5 Add catalogue entry UI-TT26, or the next free UI-TT id after `remove-finished-set-on-hold`'s, and its test in `__tests__/screens/tracking-timers.test.tsx`:
  - Holding Skip on a set showing 8 reps stores it with 0 reps and its shown weight, marks it skipped and read-only, slides to the next set, and pulses once.
  - A tap stores 8 reps.
  - A hold while another timer runs changes nothing.
  - A failed write alerts "Could not save set" and reloads.

  Verify: the test passes.
- [x] 2.6 Update R-TRK-8, R-TRK-9 / R-CMP-TIMER and R-TRK-10 in `guidelines/SPEC-LLM-v2.md` (design decision 5). Verify: the text matches the `session-tracking` delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
- [ ] 3.2 On the emulator, hold Skip on a set: the reps show 0, a pulse is felt, the card slides on, and Replay shows that set as "Skipped". If `expo-haptics` was added here, rebuild the dev build first. Verify: observed.
