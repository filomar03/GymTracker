## MODIFIED Requirements

### Requirement: Tracking screen opens the in-progress session
The tracking screen SHALL show the in-progress session of the plan identified by the route, presenting each exercise of the plan in order as a block with the exercise name and tips, the controls of one set at a time (see "Exercise block tracks one set at a time"), and a feedback field. Next to the plan title it SHALL show the time elapsed since the session started, in whole minutes (for example "12 min", at least 1), and SHALL keep it current while the screen is open. When no in-progress session belongs to that plan, the screen SHALL show a message instead of the tracking content and SHALL NOT start a session.

#### Scenario: Resuming shows recorded values
- **WHEN** the user resumes an in-progress session in which set 1 of bench press was recorded at 8 reps and 60 kg and its timer was skipped
- **THEN** the tracking screen shows bench press on a set that is still open, and set 1 with 8 reps and 60 kg when the user steps back to it

#### Scenario: No session for the plan
- **WHEN** the tracking route is opened for a plan that has no in-progress session
- **THEN** a message says there is no session in progress for this plan and no session is created

#### Scenario: Elapsed minutes beside the title
- **WHEN** the tracking screen opens for a session that started 12 minutes ago
- **THEN** "12 min" is shown next to the plan title

#### Scenario: Elapsed minutes keep updating
- **WHEN** the screen stays open with no rest timer running and one more minute passes
- **THEN** the figure advances to "13 min" without any user action

#### Scenario: Just started
- **WHEN** the session started a few seconds ago
- **THEN** "1 min" is shown
