# Proposal

## Why

Since `fix-press-after-hold`, a hold on a rest-timer control only takes effect when the finger lifts: after the pulse nothing happens on screen while the finger stays down, so the app feels unresponsive. The action should happen the moment the hold time is reached, without bringing back the lost next press.

## What Changes

- A hold on a rest-timer control (reset a running timer, skip with 0 reps, un-record the last finished set) **takes effect as soon as the half second is reached**, with the pulse, while the finger is still down.
- The hold counts only if the finger **stays in place**: moving it about 10 dp or more, off the control, or into a scroll before the half second abandons it.
- Lifting the finger after a hold does nothing: no tap, and no press on a control that appeared under the finger.
- A hold that was recognised can no longer be undone by moving away (it has already happened).
- Unchanged: the half-second duration, the pulse's strength, taps, accessibility actions, and that the press after a hold works.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: "A hold acts when the finger lifts" is replaced by a requirement that a hold acts at the threshold.

## Impact

- `src/components/rest-timer.tsx` and `src/components/icon-button.tsx`: the holds are recognised by `react-native-gesture-handler` (already a dependency; no native rebuild).
- `src/hooks/use-release-hold.ts`: replaced.
- Tests: C-T07, C-T08, C-T09, C-T11, C-T13, the screen tests that hold, the `holdAndRelease` helper in `test/render.tsx`, and their entries in `guidelines/test catalog`; a new device-checklist entry.
- Docs: the rest-timer hold wording in `guidelines/SPEC-LLM-v2.md`.
- The long presses on plan, Resume and day cards are out of scope.
