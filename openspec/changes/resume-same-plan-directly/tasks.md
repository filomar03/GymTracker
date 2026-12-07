# Tasks

## 1. Service read

- [x] 1.1 Add `isTrackingPlan(planId)` to `src/services/tracking.ts`: true when a session is in progress and its plan is in `getChainIds(planId)` (design decision 1). Add an SS catalogue entry and its test in `__tests__/services/tracking-lifecycle.test.ts`: true for the tracked plan, true for its clone after a mid-session modify (SC-01), false for another plan, false with no session, false for a missing plan. Verify: `npm test -- tracking-lifecycle` passes and `src/services` coverage holds.

## 2. Home card tap

- [x] 2.1 In `handleCardTap` (`src/app/(tabs)/workouts/index.tsx`), when `isTrackingPlan(plan.id)` push `/workouts/tracking/<inProgress.planId>` instead of showing the choice (design decision 2). Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 2.2 Add a UI-H entry and its test in `__tests__/screens/home.test.tsx`: with Alpha in progress, tapping Alpha opens Alpha's tracking screen with no dialog and creates no session; after a mid-session modify of Alpha, tapping its card opens the original version's tracking. Keep UI-H05 and UI-H20 on Beta (another plan) and state that in their catalogue text. Verify: `npm test -- home` passes.
- [x] 2.3 Re-run UI-H08 (KB-9) and apply design decision 3: retire KB-9 (normal test, register entry retired) if it passes, or record the new behaviour as a known bug with a `test.failing`. Verify: `npm test -- home known-bugs catalogue` passes.
- [x] 2.4 Update R-HOME-5 and R-HOME-7 in `guidelines/SPEC-LLM-v2.md`. Verify: the text matches the `app-foundation` delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`; on the emulator, with a session in progress, tap its plan's card (tracking opens directly) and another plan's card (the choice shows). Verify: all pass and both behaviours are observed.
  - Done 2026-12-07: lint, typecheck and `npm test` (1503 tests, coverage thresholds met) pass. On the emulator, with a Push session in progress, a tap on the Push card opened its tracking screen with no dialog (back returned home), and a tap on Pull showed "In progress: Push" with Resume, Complete, Discard, Cancel. Decision 3: UI-H08 passes, KB-9 retired; the double tap now pushes tracking twice, recorded as KB-18 (UI-H23, `test.failing`).
