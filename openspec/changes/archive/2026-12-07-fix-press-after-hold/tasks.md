# Tasks

## 1. Reproduce

- [x] 1.1 On the emulator with the current build, hold Skip (`input swipe x y x y 700`), then tap the next set's Skip, and read the session's sets from the device database; repeat with a hold-reset followed by a tap on Start. Then try the spike of design decision 1 (run the hold handler on release) and repeat. Verify: the notes record that the press after a hold is lost before the spike and works with it; if not, stop and revisit the design.
  - Done 2026-12-07. Before the fix, on the emulator build with `faster-hold-stronger-haptics`: the press after a hold-reset (a tap and a hold on Skip) and after a hold-skip (the previous-set arrow) did nothing on screen, four times; the second press always worked. Read from the screen state, not the database. The spike was the fix itself (tasks 2.1-2.2): with it, every press after a hold worked, and the sets read back from the device database match (DV-12).

## 2. Act on release

- [x] 2.1 In `src/components/rest-timer.tsx` and `src/components/icon-button.tsx`, arm the hold on `onLongPress` (pulsing with `holdPulse()`), and run it on `onPressOut` when armed (design decisions 2-4). Keep accessibility actions immediate. Remove the pulse from `handleTimerReset`, `handleTimerSkipZero` and `handleTimerUndo` in `src/hooks/use-tracking-session.ts`. Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 2.2 Update C-T07, C-T08 and C-T11 (a hold calls its handler on `pressOut` after `longPress`, not on `longPress` alone; a `pressOut` without a `longPress` is a tap) and add a C-T entry: a `longPress` pulses at once and a `pressOut` without `longPress` never pulses. Update the screen tests that hold (UI-TT17, UI-TT22-26) to fire `longPress` then `pressOut`. Update the catalogue entries. Verify: `npm test -- rest-timer tracking` passes.
- [x] 2.3 Update R-TRK-9 / R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md` (holds act on release, the pulse at recognition, the next press works). Verify: the text matches the `session-tracking` delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
- [x] 3.2 On the emulator, repeat task 1.1's sequences: every press after a hold works. Add a device-checklist DV entry with the result. Verify: the entry exists with the observed result.
  - Done 2026-12-07: lint, typecheck and `npm test` (1505 tests) pass; the emulator sequences are DV-12.
