# Spec Delta

## ADDED Requirements

### Requirement: Weights are stored to three decimals
Every weight the service layer writes SHALL be a finite number of zero or more, stored rounded to 3 decimals. Zero SHALL be a recorded weight like any other; there SHALL be no "not recorded" weight value.

#### Scenario: Weight is rounded on write
- **WHEN** a set's weight is recorded as 61.12549
- **THEN** reading the session back gives 61.125

#### Scenario: Zero is recorded
- **WHEN** a set's weight is recorded as 0
- **THEN** reading the session back gives 0 for that set

## MODIFIED Requirements

### Requirement: TrackingService owns the session lifecycle
TrackingService SHALL expose startSession, set and feedback recording, completeSession, deleteSession, sessionInProgress, and session reads, and SHALL enforce the session-creation, single-in-progress-session, and session-structure rules of `guidelines/SPEC-LLM.md` (R-INV-4, R-SES-*). Starting a new session SHALL be refused while any session has no `ended_at`.

#### Scenario: Starting a session mirrors the plan
- **WHEN** a session is started for a plan
- **THEN** a session row is created with `started_at` set and `ended_at` null, one session exercise per plan exercise in position order, and one set row per set carrying the target reps and a weight equal to that set's history seed, or 0 when it has none

#### Scenario: Start is refused while a session is in progress
- **WHEN** a session is started while an in-progress session exists
- **THEN** the start is refused and no new session is created

#### Scenario: Completing a session ends it
- **WHEN** a session is completed
- **THEN** its `ended_at` is set

#### Scenario: Deleting a session removes its recorded data
- **WHEN** a tracked session is deleted
- **THEN** the session and all of its recorded exercise and set data are removed

### Requirement: TrackingService returns tracking view models
TrackingService SHALL return screen-ready shapes: tracking state (per set, the target and current reps, the current weight, whether the set has history, the slider bounds, the set's rest-timer data, and the per-exercise prefilled feedback), session summary (workout title, start time, duration), session replay (recorded sets and feedback per exercise), and the single in-progress session when one exists.

#### Scenario: Tracking state is seeded from chain history
- **WHEN** the tracking state of a plan is requested
- **THEN** each set's seed is the weight of that set index of that exercise in the most recent completed session of the chain (0 included), the slider bounds are the seed plus or minus 50 percent (0 to 100 for a seed of 0 or for a set without history), sets without history are marked as such, and each exercise's feedback is prefilled from the chain's most recent completed session containing it

#### Scenario: Day summaries include the duration
- **WHEN** the sessions of a day are requested
- **THEN** each summary contains the workout title, the start time, and the duration when the session is completed

### Requirement: Exercise history is resolved across the chain
For an exercise of a plan, the service layer SHALL resolve history across the plan's entire version chain by matching exercise id: every set of that exercise in any version of the chain is returned, weights of 0 included, and each point is marked with the plan version it belongs to. Only versions of the same chain are included.

#### Scenario: History includes parent versions
- **WHEN** history is requested for an exercise that also exists in the plan's archived parent versions
- **THEN** recorded sets from those versions are included, each marked with the plan version that owns it

#### Scenario: Zero weights are part of the history
- **WHEN** a session of the chain recorded a set of the exercise at 0
- **THEN** that set appears in the history with a weight of 0

#### Scenario: Unrelated plans are excluded
- **WHEN** a plan outside the chain contains an exercise with the same name
- **THEN** its sessions are not included in the chain's history
