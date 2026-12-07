# Tasks

## 1. Quicker holds

- [x] 1.1 Set `RESET_HOLD_MS` to 500 in `src/components/rest-timer.tsx` and update its doc comments ("half a second"). Update C-T07 in `__tests__/components/rest-timer-badge.test.tsx` and its catalogue text (the hold delay is 500 ms). Verify: `npm test -- rest-timer` passes.
- [x] 1.2 Update R-TRK-8 and R-TRK-9 / R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md` ("one second" → "half a second" for the three holds). Verify: `grep -n "one second" guidelines/SPEC-LLM-v2.md` lists no rest-timer hold, and the text matches the `session-tracking` delta.

## 2. Firmer pulse

- [x] 2.1 In `src/utils/haptics.ts`, make `holdPulse()` call `Vibration.vibrate(HOLD_PULSE_MS)` (60 ms) on Android and `impactAsync(ImpactFeedbackStyle.Heavy)` elsewhere, keeping a rejected promise swallowed (design decisions 2-4). Verify: `npx tsc --noEmit`.
- [x] 2.2 Update U-39 in `guidelines/test catalog` and `__tests__/utils/haptics.test.ts`: Android vibrates 60 ms through `Vibration.vibrate` and calls no expo-haptics method; iOS asks for a heavy impact; a rejection is still swallowed. Screen tests that count pulses through the haptics mock (UI-TT17, UI-TT22-26) must count the new call: extend `test/mocks/haptics.ts`'s `pulses()` or the shared `Vibration` spy so they still pass unchanged. Verify: `npm test -- haptics tracking` passes and `src/utils` coverage stays at 100%.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
  - Done 2026-12-07: lint, typecheck and `npm run test:coverage` (1506 tests, `src/utils` at 100%) pass.
- [x] 3.2 On the emulator, hold a running badge, Skip and the last finished badge for about 0.6 s: each acts; a 0.3 s press doesn't. `dumpsys vibrator_manager` shows a 60 ms vibration per hold at default amplitude. Update DV-09 with the result, and note the phone check (feel) as pending until the phone is attached. Verify: the DV-09 entry states the observed result.
  - Done 2026-12-07 on the emulator, recorded in DV-09: the three 0.6 s holds act with one 60 ms default-amplitude vibration each, 0.3 s presses don't act. The phone check (feel) is pending until the phone is attached.
