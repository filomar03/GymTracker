## MODIFIED Requirements

### Requirement: Rewriting a completed session's dates
The service layer SHALL offer a write that sets the start and end instants of a completed session. It SHALL reject, writing nothing, a session that does not exist, an instant that is not a valid ISO-8601 instant, an end before the start, and an end after the current time. For the session in progress it SHALL follow "Rewriting the start of the session in progress" instead. A replay edit that carries a start or end SHALL apply it together with its set and feedback changes. Changing the start SHALL move the session to the local calendar day of the new start in every date-based read.

#### Scenario: Valid rewrite
- **WHEN** the dates of a completed session are set to a start and a later end in the past
- **THEN** reading the session returns them, and the day reads list it on the local day of the new start only

#### Scenario: End before start rejected
- **WHEN** the end given is before the start given
- **THEN** the call fails and the stored start and end are unchanged

#### Scenario: In-progress session rejected
- **WHEN** an end is written for the session in progress, alone or with a start
- **THEN** the call fails, nothing is written, and the session stays in progress

#### Scenario: Future end rejected
- **WHEN** the end given is after the current time
- **THEN** the call fails and the stored start and end are unchanged

## ADDED Requirements

### Requirement: Rewriting the start of the session in progress
The date write SHALL accept a new start for the session in progress when the start is a valid stored-form instant no later than the current time, and SHALL leave its end null. It SHALL reject, writing nothing, an end for it and a start after the current time. Only completing a session SHALL set its end. The new start SHALL be what every later read of the session returns: the in-progress session read, tracking state and, once completed, the day reads.

#### Scenario: Start of the session in progress rewritten
- **WHEN** the start of the session in progress is set to an instant 20 minutes before now
- **THEN** reading the in-progress session returns that start, its end is still null, and it is still the session in progress

#### Scenario: Future start rejected
- **WHEN** the start of the session in progress is set to an instant after the current time
- **THEN** the call fails and the stored start is unchanged

#### Scenario: Replay edit of the session in progress
- **WHEN** a replay edit of the session in progress carries a new start together with a changed set and feedback
- **THEN** all three are written and the session stays in progress

#### Scenario: Rejected start writes nothing else
- **WHEN** a replay edit of the session in progress carries a start after the current time together with a changed set
- **THEN** the call fails and neither the start nor the set is written

#### Scenario: Completing keeps the rewritten start
- **WHEN** the start of the session in progress was moved to yesterday and the session is then completed
- **THEN** the session ends now, keeps yesterday's start, and the day reads list it on yesterday's local day
