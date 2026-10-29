# Spec Delta

## Purpose

Defines GymTracker's automated verification contract: how the test suite runs, what product rules and data-consistency guarantees it must cover, and how known spec violations and spec gaps are tracked until they are resolved.

## ADDED Requirements

### Requirement: Single headless test command
The project SHALL provide one command, `npm test`, that runs the whole test suite on a development machine without a device, emulator, development build or network access, and exits with a non-zero status when any test fails.

#### Scenario: Suite runs on a bare checkout
- **WHEN** a developer runs `npm test` after installing dependencies, with no device or emulator connected and no network
- **THEN** every test runs and the command reports the results

#### Scenario: A failing test fails the command
- **WHEN** any test fails
- **THEN** `npm test` exits with a non-zero status

### Requirement: Deterministic test runs
Test results SHALL NOT depend on the machine's time zone, locale or wall clock, or on test order. Time SHALL be controlled by the tests, and randomized tests SHALL use a fixed seed. A randomized failure SHALL report the seed and step that reproduce it.

#### Scenario: Same result on any machine
- **WHEN** the suite runs on two machines set to different time zones and locales
- **THEN** both runs produce the same results

#### Scenario: Randomized failure is reproducible
- **WHEN** a randomized sequence test fails
- **THEN** the failure message names the seed and the step index, and rerunning with that seed fails at the same step

### Requirement: Tests use a real database
Service and screen tests SHALL run against a real SQLite database created from the app's own schema with foreign-key enforcement on. Each test SHALL start from an empty database. Database queries and service functions SHALL NOT be replaced by test doubles in these tests.

#### Scenario: Fresh database per test
- **WHEN** a test creates plans and sessions
- **THEN** the next test starts with every table empty

#### Scenario: Schema constraints are live
- **WHEN** a test inserts a second plan with an existing `parent_id`, or a row that references a missing row
- **THEN** the database rejects the write

### Requirement: Database consistency is checked after every mutation
After every test step that writes through the service layer, the suite SHALL verify the whole database. The check SHALL cover R-INV-1…R-INV-4, foreign keys, positions and set indexes 1..n without gaps, and the stored value ranges of weights, reps, feedback, titles and names.

#### Scenario: Invariants hold after a write
- **WHEN** any create, modify, delete, reactivate, start, record, complete or session-delete call returns
- **THEN** the check confirms: no two plans share a parent; each chain has at most one active plan, and it is the tail; no hidden plan lacks both a session and a child; at most one session is in progress; there are no foreign-key violations

#### Scenario: Session rows match their plan version
- **WHEN** the check inspects a session
- **THEN** each of its exercise rows references a `WorkoutExercise` of the session's own plan version, and each exercise has exactly one set per planned set with `set_idx` 1..n

#### Scenario: Stored values are sanitized
- **WHEN** the check inspects stored values
- **THEN** every weight is finite, ≥ 0 and has at most 3 decimals; every rep count is an integer ≥ 0; no feedback is empty or whitespace-only; every plan title and exercise name is non-blank and trimmed; every completed session ends at or after its start

### Requirement: Rejected operations leave the database unchanged
For every rule violation a service rejects, the suite SHALL verify that the call threw and that the database is unchanged. For every multi-row service operation, the suite SHALL inject a failure partway through and verify that nothing the operation wrote persists.

#### Scenario: Validation rejection persists nothing
- **WHEN** a plan is created or modified with a blank title, a blank exercise name, or non-positive-integer sets or reps
- **THEN** the call throws and every table is identical to before the call

#### Scenario: Mid-operation failure rolls back
- **WHEN** a database write fails partway through starting a session, creating, modifying, deleting or reactivating a plan, or deleting a session
- **THEN** the call throws and every table is identical to before the call

### Requirement: Randomized operation sequences keep the invariants
The suite SHALL run seeded random sequences of service calls, valid and invalid, mixing plan, chain and session operations. After each step it SHALL run the consistency check and verify that a rejected step changed nothing.

#### Scenario: Long random sequence
- **WHEN** a sequence of at least 200 random operations runs for each of several fixed seeds
- **THEN** the consistency check passes after every step, and every step that threw left the database unchanged

### Requirement: Deletion safety is covered
The suite SHALL verify R-PLAN-DELETE, R-PLAN-DEFERRED and R-SES-DELETE. Data that must be kept is never hard-deleted. Data that must go is removed completely. Nothing outside the targeted chain changes.

#### Scenario: Plan with sessions is hidden, not removed
- **WHEN** the active tail is deleted while it has any session, completed or in progress
- **THEN** it is hidden, and it and its sessions, exercises and sets all remain

#### Scenario: Session-less tail cascades upward
- **WHEN** a session-less active tail is deleted
- **THEN** it and its `WorkoutExercise` rows are removed, and every hidden ancestor up the chain that has neither a session nor a child is removed too; the walk stops at the first ancestor with a session

#### Scenario: Session delete removes everything recorded
- **WHEN** a session is deleted (including discarding the in-progress one)
- **THEN** its exercise and set rows are gone, other sessions are untouched, and R-PLAN-DEFERRED runs on its plan

#### Scenario: Other chains are untouched
- **WHEN** any delete runs on one chain
- **THEN** every row of every other chain, and every `Exercise` row, is unchanged

### Requirement: In-progress session interactions are covered
The suite SHALL verify R-INV-4 and R-SES-* across every way of reaching the in-progress session: start, resume, record, complete and discard. It SHALL also cover editing, deleting or reactivating a plan in its chain while a session is in progress.

#### Scenario: Second start refused
- **WHEN** a session is in progress and another start is attempted for any plan
- **THEN** it is rejected and no session is created

#### Scenario: Editing the tracked plan mid-session
- **WHEN** the plan whose session is in progress is modified so that it is cloned
- **THEN** the session stays on the original version, it can still be recorded and completed, and the new version's next session seeds from it once completed

#### Scenario: In-progress session never changes the home list
- **WHEN** a session is started, recorded and left in progress
- **THEN** every plan card keeps its position, last-tracked date and duration estimate (R-HOME-3)

### Requirement: Plan edits and chain manipulation are covered
The suite SHALL verify R-PLAN-CREATE, R-PLAN-MODIFY, R-PLAN-REACTIVATE, R-PLAN-MRU and R-PLAN-ESTIMATE, and chain-scoped history and seeds (R-SES-SEED, R-SES-FEEDBACK, R-SES-HISTORY), over chains of several versions.

#### Scenario: Title-only and tips-only edits do not clone
- **WHEN** only the title, or only an exercise's tips, changes
- **THEN** the plan keeps its id and no new version is created

#### Scenario: History crosses versions but not chains
- **WHEN** two chains share an exercise name and one chain has several versions
- **THEN** seeds, feedback prefill and history for that exercise include every version of the same chain and nothing from the other chain

### Requirement: Input sanitization from the UI is covered
The suite SHALL verify that every value the UI sends to the service layer is parsed, validated and normalized before it is stored. Invalid input SHALL be blocked with a visible message and SHALL write nothing. This covers form fields, typed weights, replay edits and route parameters.

#### Scenario: Malformed form numbers
- **WHEN** the plan form is saved with empty, non-numeric, fractional or negative sets, reps or rest
- **THEN** a message is shown and nothing is persisted

#### Scenario: Malformed route parameters
- **WHEN** a screen is opened with a non-numeric or unknown id, or a malformed date
- **THEN** it shows its not-found message or an alert and writes nothing

### Requirement: Every built screen has UI tests
Every screen marked [built] in SPEC-LLM §8, and the shared Resume card, SHALL have tests that render it through the app's navigation with the real services. The tests SHALL drive it the way a user does, finding elements by accessibility label or visible text. They SHALL assert what is visible, which navigation happens and what is written to the database. Snapshot tests SHALL NOT be used.

#### Scenario: Interaction reaches the database
- **WHEN** a UI test taps, types or long-presses on a screen
- **THEN** it asserts the screen's visible result and the resulting database state

#### Scenario: Native-only behaviour is driven by fakes
- **WHEN** a screen depends on the slider, vibration, app foreground state or the volume-down key
- **THEN** the test drives and observes it through a controllable fake and asserts the screen's reaction

### Requirement: Tests are traceable to rule ids
Each test SHALL name, in its title, the SPEC-LLM rule ids it covers, or the known-bug or spec-gap id it pins. Every rule id in SPEC-LLM §3–§5 SHALL be covered by at least one test.

#### Scenario: Rule coverage audit
- **WHEN** the test titles are searched for each R-INV, R-PLAN and R-SES rule id
- **THEN** every id is found at least once

### Requirement: Known spec violations are tracked as expected failures
A test that encodes SPEC-LLM behaviour the code violates SHALL be marked as an expected failure. It SHALL name a known-bug id, and that id SHALL have an entry in `guidelines/known bugs` stating the violated rule, the symptom, a reproduction and the test that pins it. The suite SHALL pass while the bug exists, and the test SHALL fail once the bug is fixed.

#### Scenario: Bug present
- **WHEN** the suite runs and the code still violates the rule
- **THEN** the expected-failure test passes as an expected failure and the suite is green

#### Scenario: Bug fixed
- **WHEN** the code is changed so that the rule holds
- **THEN** the expected-failure test is reported as unexpectedly passing, which prompts turning it into a normal test and removing the entry from `guidelines/known bugs`

### Requirement: Spec gaps are pinned by characterization tests
Some behaviour follows SPEC-LLM as written but looks unintended. Each such spec gap SHALL be listed in `guidelines/known bugs` under its own heading, with an id. It SHALL be pinned by a normal test that asserts the current behaviour, so changing that behaviour is a deliberate decision.

#### Scenario: Gap behaviour changes
- **WHEN** code changes the behaviour described by a spec gap
- **THEN** its characterization test fails and names the gap id

### Requirement: Core code coverage is enforced
The project SHALL provide `npm run test:coverage`, which reports line and branch coverage. It SHALL fail when coverage of the database, service and utility code drops below the thresholds recorded in the test configuration.

#### Scenario: Coverage drops
- **WHEN** code is added under the database, service or utility directories without tests, and coverage falls below a threshold
- **THEN** `npm run test:coverage` exits with a non-zero status naming the threshold

### Requirement: Tests are part of the done gate
The project's agent instructions SHALL require the test suite to pass, alongside lint and typecheck, before any task is declared done.

#### Scenario: Agent finishing a task
- **WHEN** an agent completes a code change in this project
- **THEN** the instructions it follows tell it to run `npm test`, lint and typecheck, and to report any failure
