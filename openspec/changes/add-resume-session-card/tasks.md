# Tasks

## 1. Home screen Resume card

- [x] 1.1 In `src/app/(tabs)/workouts/index.tsx`, add `inProgress` state loaded in the focus `refresh` alongside the plans, and add a start-time helper (`"Started today at 14:32"`, else `"Started 21 Oct, 14:32"` with the year when not current); verify with `npx tsc --noEmit`
- [x] 1.2 Add a compact `ResumeCard` component and render it, only when `inProgress` is set, pinned at the bottom of the screen in a footer outside the plan `ScrollView`, separated by a divider (details: plan title, start time); tap pushes `/workouts/tracking/${planId}`, long-press calls `showInProgressPopup`; verify on a device/emulator that it shows only during a session, tap resumes, hold shows the resume/complete/discard dialog, and complete/discard make it disappear
- [x] 1.3 Remove the startup mount effect, `mountedRef`, and unused imports; keep the plan-card tap guard; verify the app launches with a session in progress without a dialog (card only), a plan-card tap still shows the dialog, and `npx expo lint` plus `npx tsc --noEmit` are clean

- [x] 1.4 Extract the shared in-progress code: `useInProgressSession()` (`src/hooks/`), `showInProgressChoice(session, onChanged)` (`src/components/`), a `ResumeFooter` (divider + `ResumeCard`) in `src/components/resume-card.tsx`, and `formatStartedAt` into `src/utils/date.ts`; switch the home screen to them, keeping the plan-card tap guard; verify with `npx tsc --noEmit`
- [x] 1.5 Render the `ResumeFooter` pinned at the bottom of `src/app/(tabs)/progress/index.tsx` (screen root becomes a `View` around the `ScrollView`), refetching the highlighted days after complete/discard; verify on a device/emulator that it shows only during a session, tap opens tracking, hold shows the same choice, and complete/discard remove it and update the highlights
- [x] 1.6 Verify on a device/emulator that, during a session, the tracked plan's own card stays in the home list in its usual position and content alongside the Resume card, and that `npx expo lint` plus `npx tsc --noEmit` are clean

## 2. Guidelines

- [x] 2.1 Update `guidelines/SPEC-LLM.md` §8.1 (add the Resume card rule; reword R-HOME-5 and R-HOME-7 to drop "on app start" and add the card's tap/hold) and any other mention of the startup choice; verify with `grep -n "app start\|startup" guidelines/SPEC-LLM.md` that none remain
- [x] 2.2 Update `guidelines/SPEC.md` §6.1 (card and hold behaviour), §7 rule 1 (drop "on app startup"), and the `InProgressSession` row ("startup / card-tap guard"); verify with `grep -n "startup" guidelines/SPEC.md` that no stale mention remains
- [x] 2.3 Update `guidelines/SPEC-LLM.md`: reword R-HOME-8 to state the card is shared with the Progress calendar and is an addition that never hides or alters the tracked plan's card; add R-PROG-3 in §8.6 citing R-HOME-8; verify with `grep -n "R-HOME-8" guidelines/SPEC-LLM.md` that both rules reference it
- [x] 2.4 Update `guidelines/SPEC.md`: the §6.1 Resume bullet (shared with Progress, addition to the plan card) and the Progress section (card pinned at the bottom); verify by reading both sections
