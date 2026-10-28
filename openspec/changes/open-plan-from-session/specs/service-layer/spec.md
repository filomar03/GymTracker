## MODIFIED Requirements

### Requirement: WorkoutService owns the plan lifecycle
WorkoutService SHALL expose the plan operations create, modify, delete, reactivate, activePlans, and estimatedDuration, and SHALL enforce the version-chain, chain-invariant, modify-as-clone, shared-exercise-identity, and service-decided deletion rules of `guidelines/SPEC-LLM.md` (R-INV-*, R-PLAN-*). Only the active tail of a chain SHALL be deletable. Reactivating an archived plan that is the tail of its chain (it has no child) SHALL make that plan active again in place, without creating a clone; reactivating an archived plan that has a child SHALL clone it as the new active tail.

#### Scenario: Exercise-list change saves as a clone
- **WHEN** an active plan is saved with a changed exercise list (members or order)
- **THEN** a clone becomes the active tail, the original is hidden, and both versions reference the same exercise rows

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
- **THEN** a clone of it is created as a child of the chain's current tail, the clone becomes the active tail, and the archived plan remains hidden

#### Scenario: Reactivating an archived tail un-archives it
- **WHEN** an archived plan that has no child (the tail of its chain, e.g. deleted while it had sessions) is reactivated
- **THEN** that same plan becomes active again with its id, title, exercises, and sessions unchanged, no plan is created, and no other plan of the chain changes

#### Scenario: Reactivating an active plan is refused
- **WHEN** reactivation is requested for a plan that is not archived
- **THEN** it fails with an error and nothing changes
