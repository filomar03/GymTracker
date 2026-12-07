# Tasks

## 1. Baseline

- [ ] 1.1 *(Deferred, 2026-12-07: no phone attached. `baseline.md` holds the procedure and an empty table; the "before" numbers need a build of `01d5693`. Tracked as DV-14.)* With the phone attached (back up its data first, always `adb -s`), reset `dumpsys gfxinfo com.anonymous.GymTracker`, have the user open and close a session from the calendar and a workout from home, and record total frames, janky frames and the frame-time percentiles for each in this change folder (`baseline.md`). Verify: the file holds one set of numbers per screen.

## 2. Animation

- [x] 2.1 Set `animation: "ios_from_right"` in the `screenOptions` of `src/app/_layout.tsx` and `src/app/(tabs)/progress/_layout.tsx`. Add a UI-N catalogue entry and its test in `__tests__/screens/navigation.test.tsx` asserting the option reaches the rendered stack screens; if the test renderer does not expose it, add a DV entry instead and say so. Verify: `npm test -- navigation catalogue` passes. *(Done: the host `RNSScreen` exposes `stackAnimation`, so UI-N11 asserts it on every stack screen; the Workouts stack got the shared options too, see design.)*
- [x] 2.2 Correct the comment in `src/app/(tabs)/_layout.tsx` and add the rule to the navigation section of `guidelines/SPEC-LLM-v2.md`. Verify: both describe the full-width push and match the spec delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify: all pass. *(All pass with the committed `theme.ts`; the uncommitted 5-colour `PlanPalette` in the working tree, not part of this change, fails U-43 and a typecheck in `plan-color.test.ts`. Lint has one old warning in `tracking-lifecycle.test.ts`.)*
- [ ] 3.2 *(Deferred: phone not attached; DV-14.)* Install a release build on the phone, have the user judge push and back on a plan card, a single-session day and a two-session day, re-measure as in 1.1 and add the result as a DV entry. Verify: the user accepts the animation and `baseline.md` has before and after numbers.
