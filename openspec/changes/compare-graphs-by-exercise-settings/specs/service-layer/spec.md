# Spec Delta

## ADDED Requirements


### Requirement: Session replay reports each exercise's settings
Each exercise of a session's replay view model SHALL carry the sets, reps, RIR target and rest of the plan version the session was tracked on.

#### Scenario: Replay of an older version
- **WHEN** a session was tracked with 4 sets of 8 reps and the plan was later changed to 3 sets of 12
- **THEN** its replay reports 4 sets and 8 reps for that exercise

## MODIFIED Requirements

### Requirement: Exercise history is resolved across the chain
For an exercise of a plan, the service layer SHALL resolve history across the plan's entire version chain by matching exercise id: every performed set (reps greater than 0) of that exercise in any completed session of any version of the chain is returned, weights of 0 included, and each point is marked with the plan version it belongs to and with the exercise's sets, reps, RIR target and rest in that version. Only versions of the same chain are included. A session in progress SHALL NOT contribute. The request MAY give a date range, from one local calendar day to another, both included: only the sets of sessions that started inside it are returned, and a session belongs to the local day of its start. Without a range every performed set of the chain is returned. Sets stored with 0 reps (not performed, as completing a session early stores the remaining sets) SHALL NOT be returned, so they move no session's weights on the graphs; seeds still use them.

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
