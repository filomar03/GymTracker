# Tasks

## 1. Shared hook

- [x] 1.1 Add a hook in `src/hooks/` that runs `load` in a layout effect on mount (and when `load` changes), then on every focus after the first, with an optional blur cleanup. Add a catalogue entry and test: one call on open, one per return, cleanup on blur and unmount, new call when `load` changes. Verify: the new test and `npm test -- catalogue` pass. *(`useFocusLoad` in `src/hooks/use-focus-load.ts`; C-M13 in `__tests__/components/focus-load.test.tsx`.)*

## 2. Screens

- [x] 2.1 Use it in the session and plan view screens. Add UI-SD and UI-V entries and tests: one read on open, a reload on return, the error dialog once. Verify: `npm test -- session view` passes, UI-V05 unchanged. *(UI-SD31, UI-V07.)*
- [x] 2.2 Use it in `useTrackingSession`, keeping `leave` as the cleanup. Add a UI-T entry and test: one load on open, expired timers recorded once. Verify: `npm test -- tracking` passes unchanged otherwise. *(UI-T17, in `tracking-timers.test.tsx` next to UI-TT06, whose flow it reuses.)*
- [x] 2.3 Add the rule to `guidelines/SPEC-LLM-v2.md`. Verify: it matches the spec delta. *(R-NAV-6.)*

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify: all pass. *(All pass with the committed `theme.ts`; the uncommitted 5-colour `PlanPalette` in the working tree fails U-43. One old lint warning in `tracking-lifecycle.test.ts`.)*
- [ ] 3.2 *(Deferred, 2026-12-07: no phone attached; DV-16.)* On the phone (release build), screen-record opening the three screens, step through the frames, and ask the user whether the tap still responds promptly; record both and the frame timings in a DV entry. Verify: no blank frame, and the user's answer is written down.
