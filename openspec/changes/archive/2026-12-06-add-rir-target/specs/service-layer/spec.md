# Spec Delta

## ADDED Requirements

### Requirement: Plan exercises carry a RIR target
Every exercise of a plan version SHALL have a RIR (reps in reserve) target: an integer from 0 to 5. It belongs to the plan version's exercise row, not to the shared exercise, so two plans using the same exercise can have different targets. Plan detail exercise blocks and every set of the tracking view model SHALL report the target of their plan exercise.

#### Scenario: Target stored and reported
- **WHEN** a plan is created with an exercise whose RIR target is 1
- **THEN** the plan detail reports RIR 1 for that exercise and every set of it in the tracking state reports a target RIR of 1

#### Scenario: Two plans, same exercise, different targets
- **WHEN** plan A uses "Squat" with RIR 1 and plan B uses "Squat" with RIR 3
- **THEN** plan A's detail reports 1 and plan B's reports 3

### Requirement: RIR target is validated on create and modify
Plan create and modify SHALL reject, persisting nothing and naming the exercise, a RIR target that is missing or not an integer from 0 to 5, whatever the caller.

#### Scenario: Out-of-range or non-integer target rejected
- **WHEN** a plan is created or modified with a RIR target of -1, 6, 1.5, NaN or a missing value
- **THEN** the call fails with a message naming the exercise and nothing is stored

#### Scenario: Bounds accepted
- **WHEN** a plan is created with RIR targets 0 and 5
- **THEN** the plan is stored with those targets

### Requirement: Existing databases gain the RIR target
A database created before the RIR target existed SHALL gain it on first use, every existing plan exercise reading a RIR target of 2, with all other data unchanged. Upgrading again SHALL change nothing, and a fresh database SHALL have the same shape as an upgraded one.

#### Scenario: Existing database is upgraded
- **WHEN** the app opens a database whose plan exercises have no RIR target
- **THEN** every plan exercise reads RIR 2 and all other rows are unchanged

#### Scenario: Upgrade is idempotent
- **WHEN** the upgrade runs on a database that already has the RIR target
- **THEN** nothing changes

## MODIFIED Requirements

### Requirement: WorkoutService owns the plan lifecycle
WorkoutService SHALL expose the plan operations create, modify, delete, reactivate, activePlans, and estimatedDuration, and SHALL enforce the version-chain, chain-invariant, modify-as-clone, shared-exercise-identity, and service-decided deletion rules of `guidelines/SPEC-LLM.md` (R-INV-*, R-PLAN-*). Only the active tail of a chain SHALL be deletable. Reactivating an archived plan that is the tail of its chain (it has no child) SHALL make that plan active again in place, without creating a clone; reactivating an archived plan that has a child SHALL clone it as the new active tail.

#### Scenario: Exercise-list change saves as a clone
- **WHEN** an active plan is saved with a changed exercise list: an exercise added, removed or reordered, or any exercise's sets, reps, RIR target or rest changed
- **THEN** a clone becomes the active tail, the original is hidden, and both versions reference the same exercise identities (each version has its own plan-exercise rows)

#### Scenario: RIR-only change saves as a clone
- **WHEN** an active plan with a tracked session is saved with only one exercise's RIR target changed from 2 to 1
- **THEN** a clone with RIR 1 becomes the active tail, the original is hidden and still reports RIR 2, and the tracked session stays on the original

#### Scenario: Title-only change edits in place
- **WHEN** only the title of an active plan changes
- **THEN** the title is updated and no clone is created

#### Scenario: Deleting a session-less tail hard-deletes
- **WHEN** an active tail with no tracked sessions is deleted
- **THEN** the tail and its exercise rows are removed, and session-less hidden ancestors are hard-deleted in turn until an ancestor with a tracked session is reached

#### Scenario: Deleting a tail with sessions hides it
- **WHEN** an active tail with at least one tracked session is deleted
- **THEN** the tail is hidden, its sessions remain, and nothing else in the chain is removed

#### Scenario: Reactivation appends a clone to the chain
- **WHEN** an archived plan that has a child is reactivated
- **THEN** a clone of it is created as a child of the chain's current tail, the clone becomes the active tail with the archived plan's exercises, sets, reps, RIR targets and rest, and the archived plan remains hidden

#### Scenario: Reactivating an archived tail un-archives it
- **WHEN** an archived plan that has no child (the tail of its chain, e.g. deleted while it had sessions) is reactivated
- **THEN** that same plan becomes active again with its id, title, exercises, and sessions unchanged, no plan is created, and no other plan of the chain changes

#### Scenario: Reactivating an active plan is refused
- **WHEN** reactivation is requested for a plan that is not archived
- **THEN** it fails with an error and nothing changes
