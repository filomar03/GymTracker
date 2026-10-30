# Spec Delta

## MODIFIED Requirements

### Requirement: Exercise history is resolved across the chain
For an exercise of a plan, the service layer SHALL resolve history across the plan's entire version chain by matching exercise id: every set of that exercise in any completed session of any version of the chain is returned, weights of 0 included, and each point is marked with the plan version it belongs to. Only versions of the same chain are included. A session in progress SHALL NOT contribute. The request MAY give a date range, from one local calendar day to another, both included: only the sets of sessions that started inside it are returned, and a session belongs to the local day of its start. Without a range every set of the chain is returned.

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

## ADDED Requirements

### Requirement: Latest exercise session in a window
For an exercise of a plan, the service layer SHALL return the start time of the most recent completed session of any version of the plan's chain in which the exercise has at least one recorded set, that started after a given instant and no later than a second given instant, or nothing when there is none. Sessions in progress, sessions of other chains and sessions without a recorded set of the exercise SHALL NOT count.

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

### Requirement: Presence of exercise history
For an exercise of a plan, the service layer SHALL tell whether the exercise has any recorded set in a completed session of any version of the plan's chain, whatever the date range of any history read.

#### Scenario: History exists
- **WHEN** a completed session of the chain recorded a set of the exercise
- **THEN** the exercise has history

#### Scenario: No history
- **WHEN** the exercise has no recorded set in any completed session of the chain, or only in a session in progress, or only in another chain
- **THEN** the exercise has no history
