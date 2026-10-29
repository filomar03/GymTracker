## MODIFIED Requirements

### Requirement: Exercise history is resolved across the chain
For an exercise of a plan, the service layer SHALL resolve history across the plan's entire version chain by matching exercise id: every set of that exercise in any completed session of any version of the chain is returned, weights of 0 included, and each point is marked with the plan version it belongs to. Only versions of the same chain are included. A session in progress SHALL NOT contribute.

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

## ADDED Requirements

### Requirement: Day and month session reads exclude the session in progress
The service reads that list the days of a month with sessions and the sessions of a day SHALL return completed sessions only; a session in progress SHALL appear in neither.

#### Scenario: Month days ignore the session in progress
- **WHEN** the only session that started on a day is in progress
- **THEN** that day is not among the days returned for its month

#### Scenario: Day list ignores the session in progress
- **WHEN** a day has one completed session and one session in progress
- **THEN** only the completed session is returned

#### Scenario: Completing makes the session appear
- **WHEN** the session in progress is completed
- **THEN** its day is returned for its month and the session is returned for that day
