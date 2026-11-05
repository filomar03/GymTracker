## 1. Date helpers

- [x] 1.1 In `src/utils/date.ts` add `durationSeconds(startedAt, endedAt)` and move `formatStartTime` there from `src/app/(tabs)/progress/day/[date].tsx` (which imports it). Unit tests in `__tests__/utils/date.test.ts` (normal, sub-minute, missing end), with catalogue entries; the day screen tests keep passing.

## 2. Session detail header

- [x] 2.1 In `src/app/progress/session/[sessionId].tsx` show `date · start time · duration` in the header line (duration omitted without an end). Screen tests in `__tests__/screens/session-detail.test.tsx` for both new scenarios (start/duration shown; header updates after a Replay end edit), with catalogue entries; run lint, `npx tsc --noEmit` and `npm test`.

## 3. Docs

- [x] 3.1 Update `guidelines/SPEC-LLM-v2.md` where the session detail header is described (R-SESS / R-DB-TIME display rule) to mention start time and duration.
