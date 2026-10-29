# Tasks

## 1. Show the card on every tab screen

- [x] 1.1 Revert the nested-screen counter: remove `nestedFocused`, `enterNested` and `useHideResumeCard` from `src/hooks/use-in-progress-session.tsx`, and the `useHideResumeCard()` call and import from `src/app/(tabs)/progress/day/[date].tsx`. Verify: `grep -rn "nestedFocused\|useHideResumeCard" src` finds nothing and `npx tsc --noEmit` passes
- [x] 1.2 In `ResumeTabBar` (`src/components/resume-card.tsx`), render `ResumeFooter` without any tab-root check, with no `getFocusedRouteNameFromRoute` import, and a doc comment saying the card shows on every tab screen and pushed screens cover it. Verify: `npx tsc --noEmit` and `npx expo lint` pass
- [x] 1.3 In the day screen, register its load with `useInProgressSessionChange` so it reloads after Complete or Discard from the card, keeping the first-load-only forward. Verify: `npx tsc --noEmit` and `npx expo lint` pass
- [x] 1.4 Device check of every scenario of "Resume card is shared across all tab screens":
  - The card shows on the day screen.
  - Day → Workouts → Progress → back: the card shows at every step.
  - It stays still on tab switches and is absent with no session.
  - It is not shown over tracking or session detail.
  - After Complete or Discard from its hold dialog, it disappears everywhere, and today's day screen updates its list.

  Verify: each scenario holds

## 2. Update the product spec

- [x] 2.1 In `guidelines/SPEC-LLM.md`, rewrite R-HOME-8's "not shown on nested tab screens" clause so the card shows on every tab screen (the Progress day screen included) and not on pushed screens. Align R-PROG-3, and add a §8.7 Day line for the card and the reload after Complete/Discard. Verify: `grep -n -i "nested tab" guidelines/SPEC-LLM.md` shows only the new wording
- [x] 2.2 Update the matching Resume card passages in `guidelines/SPEC.md` (find them with `grep -n -i resume guidelines/SPEC.md`), keeping its human-oriented tone. Verify: no passage there says the card is hidden on the day screen
