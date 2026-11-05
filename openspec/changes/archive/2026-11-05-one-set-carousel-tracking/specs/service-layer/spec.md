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

### Requirement: Exercise history is resolved across the chain
For an exercise of a plan, the service layer SHALL resolve history across the plan's entire version chain by matching exercise id: every performed set (reps greater than 0) of that exercise in any completed session of any version of the chain is returned, weights of 0 included, and each point is marked with the plan version it belongs to. Only versions of the same chain are included. A session in progress SHALL NOT contribute. The request MAY give a date range, from one local calendar day to another, both included: only the sets of sessions that started inside it are returned, and a session belongs to the local day of its start. Without a range every performed set of the chain is returned. Sets stored with 0 reps (not performed, as completing a session early stores the remaining sets) SHALL NOT be returned, so they move no session's weights on the graphs; seeds still use them.

#### Scenario: History includes parent versions
- **WHEN** history is requested for an exercise that also exists in the plan's archived parent versions
- **THEN** recorded sets from those versions are included, each marked with the plan version that owns it

#### Scenario: Zero weights are part of the history
- **WHEN** a session of the chain recorded a set of the exercise at 0
- **THEN** that set appears in the history with a weight of 0

#### Scenario: Unrelated plans are excluded
- **WHEN** a plan outside the chain contains an exercise with the same name
- **THEN** its sessions are not included in the chain's history

#### Scenario: Session in progress is excluded
- **WHEN** a session of the chain is in progress and holds recorded sets of the exercise
- **THEN** none of its sets appear in the history until it is completed

#### Scenario: Range limits the history
- **WHEN** history is requested with a range from 1 January to 31 March and the chain has completed sessions on 31 December, 1 January, 31 March and 1 April
- **THEN** only the sets of the sessions of 1 January and 31 March are returned, still oldest first

#### Scenario: A session belongs to its local day
- **WHEN** a session started at 00:30 on 1 January local time, which is 31 December in UTC, and the range starts on 1 January
- **THEN** its sets are returned

#### Scenario: No range
- **WHEN** history is requested without a range
- **THEN** every set of the chain is returned, as before

#### Scenario: Sets not performed are left out
- **WHEN** a session of the chain was completed early, so its last sets were stored with 0 reps at their seed
- **THEN** those sets do not appear in the history, and the sets performed in that session do

### Requirement: Latest exercise session in a window
For an exercise of a plan, the service layer SHALL return the start time of the most recent completed session of any version of the plan's chain in which the exercise has at least one performed set (reps greater than 0), that started after a given instant and no later than a second given instant, or nothing when there is none. Sessions in progress, sessions of other chains and sessions without a performed set of the exercise SHALL NOT count.

#### Scenario: Latest session in the window
- **WHEN** the chain has completed sessions with sets of the exercise 10, 40 and 100 days after the given instant and the window ends 60 days after it
- **THEN** the session 40 days after the instant is returned

#### Scenario: Any version counts
- **WHEN** the latest qualifying session in the window belongs to an archived version of the chain
- **THEN** it is returned

#### Scenario: Sessions without the exercise do not count
- **WHEN** the latest completed session of the chain in the window recorded no set of the exercise, and an earlier one in the window did
- **THEN** the earlier session is returned

#### Scenario: Nothing in the window
- **WHEN** the chain has no qualifying completed session in the window, or only a session in progress
- **THEN** nothing is returned

#### Scenario: The instant itself is excluded
- **WHEN** the only qualifying completed session of the chain started exactly at the given instant
- **THEN** nothing is returned

#### Scenario: A session whose sets were not performed does not count
- **WHEN** the only completed session of the chain in the window stored the exercise's sets with 0 reps
- **THEN** nothing is returned

### Requirement: Presence of exercise history
For an exercise of a plan, the service layer SHALL tell whether the exercise has any performed set (reps greater than 0) in a completed session of any version of the plan's chain, whatever the date range of any history read.

#### Scenario: History exists
- **WHEN** a completed session of the chain recorded a set of the exercise
- **THEN** the exercise has history

#### Scenario: No history
- **WHEN** the exercise has no recorded set in any completed session of the chain, or only in a session in progress, or only in another chain
- **THEN** the exercise has no history

#### Scenario: Only sets not performed
- **WHEN** every stored set of the exercise in the chain's completed sessions has 0 reps
- **THEN** the exercise has no history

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
