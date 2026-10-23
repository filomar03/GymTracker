# Spec Delta

## Purpose

Defines the workout plan domain: plans form version chains, hidden plans are
archived and readable only through their sessions, and deletion is decided by
the service as soft (hide) or hard (remove) so the chain never ends in an
inconsistent state.

## ADDED Requirements

### Requirement: Plan version chain
A workout plan SHALL be identified by `id`, `title`, `parent_id`, and a `hidden` flag, and two plans SHALL NOT share the same `parent_id`. A plan whose `parent_id` is NULL is the root of its version chain, and the chain follows `parent_id` links from the tail to the root. A plan is ACTIVE when `hidden` is false; each chain SHALL have at most one active plan, which is the chain's tail.

#### Scenario: Fresh plan is the only active plan of its chain
- **WHEN** a new plan is created with `parent_id` NULL and `hidden` false
- **THEN** it is the root and the tail of its chain, and it is active

#### Scenario: Modifying a plan creates a new tail
- **WHEN** an active plan P is modified
- **THEN** a clone P' is created with `parent_id` = P.id and `hidden` false, P becomes `hidden` true, and P' is the chain's new active tail

### Requirement: Chain invariant
A plan SHALL NOT be hidden while it has neither a tracked session nor a child plan. Every hidden plan SHALL keep at least one tracked session or have a child in the chain.

#### Scenario: Hidden plan with history satisfies the invariant
- **WHEN** plan P is hidden and has tracked sessions
- **THEN** P is consistent even though it has no child

#### Scenario: Hidden plan without history and without a child is inconsistent
- **WHEN** plan P is hidden, has no tracked sessions, and has no child
- **THEN** P MUST have been hard-deleted; such a state MUST NOT exist in the database

### Requirement: Modify as clone
Modifying an active plan SHALL create a clone of the plan as a new child of the plan and SHALL hide the original, whenever the exercise list (its members or their order) changes. If only the title changes, the plan SHALL be updated in place without creating a clone. The clone SHALL reuse the same `Exercise` rows (same `exercise_id`) as the original, so the exercise identity is stable across the whole chain.

#### Scenario: Exercise-list change clones the plan
- **WHEN** active plan P with exercises [bench, squat] is modified so that its exercise list changes
- **THEN** the clone P' has WorkoutExercise rows referencing the same `exercise_id` values as P, in the new positions, and P is hidden

#### Scenario: Title-only change edits in place
- **WHEN** the user changes only the title of an active plan
- **THEN** the plan's title is updated and no clone is created; the plan stays active with the same id

### Requirement: Exercise identity is shared across the chain
Each plan version in a chain SHALL have its own `WorkoutExercise` rows, but rows for the same logical exercise across versions SHALL share the same `exercise_id`. A plan version's exercises SHALL be unique by (workout_id, position).

#### Scenario: Two versions reference the same exercise row
- **WHEN** plan P (root) and its clone P' both contain "bench press"
- **THEN** the WorkoutExercise rows for bench press in P and in P' reference the same Exercise.id

### Requirement: Deleting a plan is decided by the service
Deleting a plan is a per-workout action with no soft/hard distinction visible in the UI, and only the active tail of a chain can be deleted; a non-tail member is never deleted directly because it is already hidden. Deleting the tail SHALL remove it (hard-delete) when it has no tracked sessions, and SHALL hide it (soft-delete) when it has tracked sessions. Removing the tail SHALL then cause chain members that would violate the chain invariant (hidden, no tracked sessions, no child) to be hard-deleted in turn, propagating upward until the first ancestor that has a tracked session. A hard-deleted plan SHALL be removed together with its WorkoutExercise rows.

#### Scenario: Deleting an active plan without sessions removes it
- **WHEN** the user deletes an active tail that has no tracked sessions
- **THEN** the tail is hard-deleted (its plan and WorkoutExercise rows are removed)

#### Scenario: Deleting a plan with history hides it
- **WHEN** the user deletes an active tail that has at least one tracked session
- **THEN** the tail is hidden, its sessions remain, and nothing else in the chain is removed

#### Scenario: Propagation is a consequence of the invariant
- **WHEN** the active tail P3 (no sessions) is removed and its parent P2 (no sessions) and grandparent P1 (has sessions) exist
- **THEN** P2 becomes hidden with no child and no sessions, which violates the chain invariant, so P2 is hard-deleted; P1 has sessions and remains hidden

#### Scenario: Non-tail members are not directly deletable
- **WHEN** a plan is a non-tail member of a chain (hidden)
- **THEN** no deletion action is offered for it in the UI; it is removed only if invariant-driven propagation reaches it

### Requirement: Deferred hard deletion
When a plan has been hidden because its chain still had tracked sessions, the service SHALL hard-delete the chain once the last tracked session of the chain is removed.

#### Scenario: Removing the last session unblocks hard deletion
- **WHEN** a hidden plan P is the only plan in its chain and its last tracked session is deleted
- **THEN** P is hard-deleted

### Requirement: Reactivating an archived plan
A hidden (archived) plan that is reachable through a child's view screen SHALL be reactivate-able. Reactivating a plan P SHALL create a clone of P as a new child of the current tail of P's chain, and the clone SHALL become the new active tail. P itself SHALL remain hidden.

#### Scenario: Reactivation appends a clone to the chain
- **WHEN** plan P (root, archived, has sessions) has an active tail T, and the user reactivates P from T's view screen
- **THEN** a clone P' of P is created with `parent_id` = T.id and `hidden` false, P' is the new active tail, and P remains hidden

### Requirement: Active plan listing with MRU order
The home screen SHALL list all active plans (one per chain) as cards sorted by the most recent tracked session's `started_at` in descending order, with ties broken by plan `id` ascending. Plans with no tracked sessions SHALL sort after all plans that have sessions, ordered by `id` ascending.

#### Scenario: MRU order by latest session
- **WHEN** plans A (last session 10:00), B (last session 09:00), and C (no sessions) are active
- **THEN** the home screen lists A, then B, then C

### Requirement: Estimated workout duration
Each workout card SHALL display an estimated duration for its plan, computed as the average of the durations (`ended_at` minus `started_at`) of the plan's tracked sessions. A plan with no completed sessions SHALL display no estimate.

#### Scenario: Average duration on the card
- **WHEN** plan P has two completed sessions of 50 and 70 minutes
- **THEN** P's card displays an estimated duration of 60 minutes
