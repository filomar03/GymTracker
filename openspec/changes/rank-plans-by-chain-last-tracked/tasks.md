# Tasks

## 1. Service

- [ ] 1.1 Add a chain-date helper in `src/services/chain.ts` (the latest completed `started_at` per active plan across all versions of its chain, own sessions for a corrupt chain) and use it in `getActivePlans` for `lastTrackedAt` and the ordering; keep the estimate per version. Verify: `__tests__/services/workout-reads.test.ts` has tests that a clone inherits the date and position, an older version's newer session wins, a hidden version counts, a corrupt chain uses its own sessions, and in-progress sessions never count.
- [ ] 1.2 Rewrite SQ-02 (it asserted a clone has no date), re-check SQ-01 and SQ-09, and update the test catalogue entries. Verify: `npm test` passes and every changed test id is in `guidelines/test catalog` / the catalogue file.

## 2. Home screen

- [ ] 2.1 Check `__tests__/screens/home.test.tsx` (and progress tests that list cards) for expectations of "Never tracked" on a modified plan; add a home test that a modified plan shows its ancestor's date and keeps its position, with "No duration estimate". Verify: the test passes, `npm run lint` and `npx tsc --noEmit` are clean.

## 3. Specs

- [ ] 3.1 Update the doc comment on `PlanCard.lastTrackedAt` and `getActivePlans`, and R-PLAN-MRU / R-HOME-2 in `guidelines/SPEC-LLM-v2.md` (drop "Computed per plan version" for the date), then sync the deltas into the main specs. Verify: `openspec validate rank-plans-by-chain-last-tracked` passes.
