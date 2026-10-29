# Tasks

## 1. Services

- [x] 1.1 `src/services/tracking.ts`: add `ended_at IS NOT NULL` to `getSessionDays` and `getDaySessions`; update their doc comments
- [x] 1.2 `getExerciseHistory`: add `ended_at IS NOT NULL`; update its doc comment (a session in progress no longer contributes)

## 2. Screens

- [x] 2.1 Day screen (`src/app/(tabs)/progress/day/[date].tsx` and its card): remove the "in progress" card state and the comment saying today's list includes the session in progress
- [x] 2.2 Check `src/app/(tabs)/progress/index.tsx` still decides single-vs-many from `getDaySessions` and that a day without completed sessions is inert

## 3. Specs

- [x] 3.1 `guidelines/SPEC-LLM.md`: update R-SES-HISTORY, R-PROG-2, R-PROG-3, R-DAY-4, the §6.1 table rows for `getSessionDays`/`getDaySessions`, and R-SESS-* mentions of in-progress sessions
- [x] 3.2 `guidelines/SPEC.md`: matching human-oriented wording

## 4. Verify

- [x] 4.1 `npx tsc --noEmit` and `npx expo lint`
- [x] 4.2 Manually: start a session, record a set; Progress calendar/day/graphs show nothing for it, Resume card still works; complete it and it appears
