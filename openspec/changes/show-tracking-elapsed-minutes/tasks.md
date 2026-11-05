# Tasks

## 1. Live elapsed minutes

- [ ] 1.1 Keep the session's `startedAt` in `useTrackingSession`'s loaded state; verify with a hook/screen test that it equals the stored start.
- [ ] 1.2 Add a header component (title + elapsed figure) driven by a 1 s clock, formatted with `formatDuration(now − startedAt)`, and use it in `src/app/workouts/tracking/[planId].tsx`; verify with screen tests (fake timers) for "12 min" on open, advancing to "13 min" after a minute with no timer running, and "1 min" right after start.
- [ ] 1.3 Add the tests' entries to `guidelines/test catalog` (ids and rule ids as required by AGENTS.md); verify each test title starts with its catalogue id.

## 2. Spec and docs

- [ ] 2.1 Update `guidelines/SPEC-LLM-v2.md` §4.5 (R-TRK-1/R-TRK-2) with the elapsed-minutes header; verify it matches the delta spec.
- [ ] 2.2 Run `npm run lint`, `npx tsc --noEmit` and `npm test`; verify all pass.
