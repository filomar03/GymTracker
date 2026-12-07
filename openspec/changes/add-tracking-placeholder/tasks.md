# Tasks

## 1. Decide whether it is needed

- [ ] 1.1 *(Deferred, 2026-12-07: no phone attached, so the change was implemented without this check; whether to keep it is decided on the phone with 3.2 and DV-17.)* With changes 1 to 3 installed on the phone, open tracking from a plan card, compare the frame timings with `use-sliding-push-animation`'s `baseline.md` and ask the user whether it is still slow or choppy. Verify: the answer is written here; if it is fine, stop and delete this change.

## 2. Placeholder

- [x] 2.1 In `src/app/workouts/tracking/[planId].tsx`, render one placeholder block per exercise until `useAfterTransition()` is true, with its height in `src/constants/theme.ts`. Add UI-T entries and tests: blocks before and cards after, and the current exercise scrolled to on resume. Verify: `npm test -- tracking theme-literals` passes. *(UI-T18 in `tracking-scroll.test.tsx`; `Size.trackingPlaceholder` is 360, a guess to check on the phone; the shared `endTransition()` test helper now lives in `test/render.tsx`.)*
- [x] 2.2 Add the rule to the tracking section of `guidelines/SPEC-LLM-v2.md`. Verify: it matches the spec delta. *(Under R-TRK-1.)*

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify: all pass. *(All pass with the committed `theme.ts`; the uncommitted 5-colour `PlanPalette` in the working tree fails U-43. One old lint warning in `tracking-lifecycle.test.ts`.)*
- [ ] 3.2 *(Deferred: phone not attached; DV-17.)* On the phone (release build), start and resume a workout and have the user compare with the build without placeholders. Verify: the user keeps it (recorded in a DV entry) or the change is reverted.
