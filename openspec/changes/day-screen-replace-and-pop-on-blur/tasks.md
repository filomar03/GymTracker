# Tasks

## 1. Day screen navigation

- [ ] 1.1 In `src/app/(tabs)/progress/day/[date].tsx`, keep the card `onPress` as `router.push(sessionRoute(session))` (replace would target the root stack and swap out the whole `(tabs)` route; the blur pop of 1.2 removes the day screen instead); verify by tapping a card then Back: the Progress calendar is shown
- [ ] 1.2 Add a `blur` listener on the screen's navigation that pops the day route by its own key, once; verify by opening a day with several sessions and switching to Workouts and back: the calendar is shown
- [ ] 1.3 Verify the Resume-card case (session in progress, day screen open, tap Resume card, Back from tracking → calendar) and that long-press delete still reloads the list in place and the single-session auto-forward still works

## 2. Specs and docs

- [x] 2.1 Update `guidelines/SPEC-LLM.md` R-DAY-2 / R-DAY-4 (and the R-HOME-8 mention of the day screen) and `guidelines/SPEC-LLM-v2.md` §4.7 with the replace-on-open and pop-on-blur behaviour
- [x] 2.2 Run `npx expo lint` and `npx tsc --noEmit`
