# Tasks

## 1. Spike the reset hold

- [x] 1.1 In `src/components/rest-timer.tsx`, recognise the running badge's hold with a long-press gesture (design decisions 1-3). On the emulator, hold with `input motionevent DOWN`, check the timer resets before `UP`, then tap Start at once. Verify: it resets under the finger and the first tap works; if not, stop and revisit the design.

## 2. All three holds

- [x] 2.1 Move the un-record and Skip holds to the same gesture (`rest-timer.tsx`, `icon-button.tsx`, with Skip's `hitSlop`), and replace `src/hooks/use-release-hold.ts`. Verify: `npx tsc --noEmit`, `npm run lint`, and no `useReleaseHold` left in `src`.
- [x] 2.2 Replace `holdAndRelease` in `test/render.tsx` with a helper that drives the control's long-press gesture (as `dragWeight` does for the slider), and update C-T07, C-T08, C-T09, C-T11, C-T13 and the screen tests that hold: the action and the pulse happen at activation, a tap neither pulses nor holds, a disabled or absent hold does nothing, the hourglass badge is not remounted from running to ringing. Update the catalogue entries. Verify: `npm test -- rest-timer tracking` passes.
- [x] 2.3 Rewrite the rest-timer hold wording in `guidelines/SPEC-LLM-v2.md`. Verify: it matches the spec delta and `grep -n "finger lifts" guidelines/SPEC-LLM-v2.md` finds nothing about holds.

## 3. Verify

- [ ] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure.
- [ ] 3.2 On the emulator, for all three holds: it acts while the finger is down; lifting presses nothing; the next tap and the next hold work; a drag away or a scroll before half a second does nothing; a short tap on Skip still skips; the session's sets in the device database match. Verify: a new DV entry records the observed results, with the phone and iOS noted as pending.
