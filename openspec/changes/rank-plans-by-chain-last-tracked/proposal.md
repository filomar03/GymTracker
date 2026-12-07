# Proposal

## Why

Modifying a plan creates a new version (a clone in the same chain), and today the home screen ranks and dates plans per version: the new version has no sessions of its own, so it shows "Never tracked" and jumps to the top of the list even though the user trained that programme yesterday. A programme is its chain, not one version of it.

## What Changes

- An active plan's last tracked date is the start of the most recent completed session of any version of its chain (ancestors and hidden versions included), not only of the version itself.
- The home screen order (R-PLAN-MRU) uses that chain date: chains with no completed session first, then by chain date, oldest first. A freshly modified plan keeps its predecessor's date and position.
- Estimated duration stays per version: the new version's exercises differ, so it keeps "No duration estimate" until it is tracked itself. This is an assumption; see design.md.
- No change to tracking, history, seeds, colours or the plan chain itself.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-foundation`: "Home screen lists active plans": order and last tracked date follow the chain.
- `service-layer`: "WorkoutService returns plan view models": the plan card's last tracked date is the chain's, and the list is ordered by it.

## Impact

- `src/services/workout.ts` (`getActivePlans`): rank and date by chain.
- `src/services/chain.ts`: a chain-members helper beside `chainColorSlots`, reused by the query.
- `src/services/types.ts`: comment on `PlanCard.lastTrackedAt`.
- Tests: `__tests__/services/workout-reads.test.ts` SQ-02 currently asserts the opposite (a fresh clone has no date even when its ancestors were tracked) and must be rewritten; `SQ-01`/`SQ-09` and home screen tests re-checked; test catalogue entries.
- `guidelines/SPEC-LLM-v2.md` R-PLAN-MRU and R-HOME-2 wording ("Computed per plan version").
