# Tasks

## 1. Shared in-progress state

- [x] 1.1 Add an `InProgressSessionProvider` (context with `inProgress`, `refresh`, and a change counter bumped by `refresh`), mounted in `src/app/(tabs)/_layout.tsx`, refetching on `(tabs)` focus. Verify: `npx tsc --noEmit` passes.
- [x] 1.2 Turn `useInProgressSession()` into a context reader keeping its return shape. Verify: typecheck passes and the hook throws a clear error outside the provider.

## 2. Card above the tab bar

- [x] 2.1 Check the SDK 58 Expo Router docs for the `Tabs` `tabBar` prop and the default bottom tab bar component. Verify: the chosen API is noted in a code comment only if non-obvious.
- [x] 2.2 Render `ResumeFooter` stacked over the default tab bar via `tabBar`, hidden when no session is in progress or the Progress stack is on `day/[date]`. Verify: on device/emulator the card sits above the bar, stays still during the tab slide, and is absent on the day screen.
- [x] 2.3 Remove `ResumeFooter` and its wrapper `View` from `workouts/index.tsx` and `progress/index.tsx`; make the card's `onChanged` trigger the provider refresh, and have both screens refetch plans/days when the provider's counter changes. Verify: Complete/Discard from the card's hold dialog updates the card, plan order, and calendar highlights.

## 3. Docs and checks

- [x] 3.1 Update R-HOME-8 and R-PROG-3 in `guidelines/SPEC-LLM.md` and the matching text in `guidelines/SPEC.md`. Verify: both files describe a single shared card above the tab bar on the two tab roots.
- [x] 3.2 Run `npx expo lint` and `npx tsc --noEmit`; manually walk the scenarios in the spec delta (switch tabs, day screen, pushed screens, no session). Verify: no lint/type errors and all scenarios behave as written.
