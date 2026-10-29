# Tasks

## 1. Implementation

- [x] 1.1 Check the SDK 58 Expo Router docs for `router.dismiss(count)` / `canDismiss` semantics
- [x] 1.2 In `src/app/workouts/view/[programId].tsx`, add a header-right X button (`xmark` SymbolView, accessibilityLabel "Close")
- [x] 1.3 On press, count consecutive `workouts/view/[programId]` routes at the top of the stack and `router.dismiss(count)`; fall back to `router.back()` when it cannot dismiss

## 2. Specs and docs

- [x] 2.1 Add R-VIEW-5 to `guidelines/SPEC-LLM.md` §8.4
- [x] 2.2 Update `guidelines/SPEC.md` to mention the close control

## 3. Verification

- [x] 3.1 Manually test chains opened from the home list and from session detail (depth 1 and 3); confirm Back still pops one screen
- [x] 3.2 Run `npx expo lint` and `npx tsc --noEmit`
