## ADDED Requirements

### Requirement: Rewriting a completed session's dates
The service layer SHALL offer a write that sets the start and end instants of a completed session. It SHALL reject, writing nothing, a session that does not exist, a session in progress, an instant that is not a valid ISO-8601 instant, an end before the start, and an end after the current time. A replay edit that carries a start or end SHALL apply it together with its set and feedback changes. Changing the start SHALL move the session to the local calendar day of the new start in every date-based read.

#### Scenario: Valid rewrite
- **WHEN** the dates of a completed session are set to a start and a later end in the past
- **THEN** reading the session returns them, and the day reads list it on the local day of the new start only

#### Scenario: End before start rejected
- **WHEN** the end given is before the start given
- **THEN** the call fails and the stored start and end are unchanged

#### Scenario: In-progress session rejected
- **WHEN** the dates of the session in progress are rewritten
- **THEN** the call fails and the session stays in progress

#### Scenario: Future end rejected
- **WHEN** the end given is after the current time
- **THEN** the call fails and the stored start and end are unchanged
