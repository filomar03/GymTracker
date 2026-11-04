## MODIFIED Requirements

### Requirement: TrackingService owns the session lifecycle
TrackingService SHALL expose startSession, ordered set recording, feedback recording, completeSession, deleteSession, sessionInProgress, and session reads, and SHALL enforce the session-creation, single-in-progress-session, and session-structure rules of `guidelines/SPEC-LLM.md` (R-INV-4, R-SES-*). Starting a new session SHALL be refused while any session has no `ended_at`.

#### Scenario: Starting a session mirrors the plan
- **WHEN** a session is started for a plan
- **THEN** a session row is created with `started_at` set and `ended_at` null and one session exercise per plan exercise in position order, with the prefilled feedback, and no set rows

#### Scenario: Start is refused while a session is in progress
- **WHEN** a session is started while an in-progress session exists
- **THEN** the start is refused and no new session is created

#### Scenario: Completing a session ends it
- **WHEN** a session is completed
- **THEN** its `ended_at` is set

#### Scenario: Deleting a session removes its recorded data
- **WHEN** a tracked session is deleted
- **THEN** the session and all of its recorded exercise and set data are removed

## ADDED Requirements

### Requirement: Sets are inserted in order
The service SHALL offer a write that inserts the next set of an in-progress session, given the exercise position, the set index, reps (an integer of 0 or more) and weight (a finite number of 0 or more, stored to three decimals). It SHALL accept a set only when every earlier set of the session (earlier sets of the same exercise, then all sets of earlier exercises) is already stored, and only for an index within the exercise's set count; otherwise it SHALL fail and write nothing. Storing a set that already exists SHALL fail.

#### Scenario: Next set is accepted
- **WHEN** set 1 of the first exercise is stored and set 2 is inserted with 8 reps and 60
- **THEN** set 2 is stored with 8 reps and 60

#### Scenario: Gap is refused
- **WHEN** no set of the first exercise is stored and set 2 is inserted
- **THEN** the call fails and nothing is stored

#### Scenario: Earlier exercise first
- **WHEN** the first exercise has an unstored set and the second exercise's set 1 is inserted
- **THEN** the call fails and nothing is stored

#### Scenario: Duplicate refused
- **WHEN** set 1 is already stored and set 1 is inserted again
- **THEN** the call fails and the stored set is unchanged

### Requirement: Completing a session fills the unstored sets
Completing an in-progress session SHALL first insert, in order, every set of every exercise that has no stored row, with 0 reps and a weight taken from a per-set value supplied by the caller when given, else the set's history seed, else 0, then end the session, all in one transaction. The home screen's completion path, which supplies no values, SHALL therefore store seeds with 0 reps. Completing an already completed session SHALL change nothing.

#### Scenario: Remaining sets get 0 reps and the supplied weight
- **WHEN** an exercise has sets 1 and 2 stored out of 4 and the session is completed with weight 62.5 supplied for set 3
- **THEN** sets 3 and 4 are stored with 0 reps, set 3 at 62.5 and set 4 at its seed, and the session is ended

#### Scenario: Completing without values uses seeds
- **WHEN** a session with no stored set is completed with no values supplied
- **THEN** every set is stored with 0 reps and its seed, or 0 when it has none

### Requirement: Tracking state reports stored sets
The tracking state SHALL tell, for every set, whether it is stored, with its stored reps and weight when it is, and its seed and target reps otherwise, so the screen can open on the first unstored set and rebuild finished timers without keeping any timer state.

#### Scenario: Stored flag
- **WHEN** the tracking state is read for a session with sets 1 and 2 of an exercise stored
- **THEN** those two sets are reported stored with their values and the others are reported unstored with their seed and target reps
