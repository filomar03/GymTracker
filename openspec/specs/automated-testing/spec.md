# automated-testing Specification

## Purpose

Defines GymTracker's automated verification contract: how the test suite runs, which product rules and data-consistency guarantees it must cover, and how known spec violations and spec gaps are tracked until they are resolved. Rule ids refer to `guidelines/SPEC-LLM-v2.md`.

## Requirements

### Requirement: Single headless test command
The project SHALL provide one command, `npm test`, that runs the whole test suite on a development machine without a device, emulator, development build or network access. It SHALL exit with a non-zero status when any test fails.

#### Scenario: Suite runs on a bare checkout
- **WHEN** a developer runs `npm test` after installing dependencies, with no device or emulator connected and no network
- **THEN** every test runs and the command reports the results

#### Scenario: A failing test fails the command
- **WHEN** any test fails
- **THEN** `npm test` exits with a non-zero status

### Requirement: Deterministic test runs
Test results SHALL NOT depend on the machine's time zone, locale or wall clock, or on test order. Time and time zone SHALL be controlled by the tests, and randomized tests SHALL use a fixed seed. A randomized failure SHALL report the seed and step that reproduce it.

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

### Requirement: Unsafe values are stopped at the SQL boundary
The test database SHALL reject any statement that binds `undefined`, a non-finite number, a boolean or an object, failing the test. A `NaN` bind SHALL fail the test unless the test explicitly allows it, which is reserved for characterization tests of malformed ids.

#### Scenario: A screen sends an undefined value
- **WHEN** any code path under test binds `undefined` or `Infinity` into a statement
- **THEN** the test fails, naming the statement

#### Scenario: Malformed id characterized
- **WHEN** a test opens a screen with a non-numeric id and has allowed `NaN` binds
- **THEN** the test passes only if the screen shows its not-found message and nothing is written

### Requirement: Database consistency is checked after every mutation
After every test step that writes through the service layer, the suite SHALL verify the whole database. The check SHALL cover:
- R-INV-1…R-INV-4 and foreign keys
- positions and set indexes 1..n without gaps
- the stored value ranges of weights (R-DB-WEIGHT), reps, feedback, titles and names
- that no completed session ends before it starts

#### Scenario: Invariants hold after a write
- **WHEN** any create, modify, delete, reactivate, start, record, complete or session-delete call returns
- **THEN** the check confirms:
  - no two plans share a parent
  - each chain has at most one active plan, and it is the tail
  - no hidden plan lacks both a session and a child
  - at most one session is in progress
  - there are no foreign-key violations

#### Scenario: Session rows match their plan version
- **WHEN** the check inspects a session
- **THEN** each of its exercise rows references a `WorkoutExercise` of the session's own plan version, and each exercise has exactly one set per planned set, with `set_idx` 1..n

#### Scenario: Stored values are sanitized
- **WHEN** the check inspects stored values
- **THEN** it confirms:
  - every weight is finite, ≥ 0 and has at most 3 decimals
  - every rep count is an integer ≥ 0
  - no feedback is empty or whitespace-only
  - every plan title and exercise name is non-blank and trimmed
  - every completed session ends at or after its start

### Requirement: Rejected operations leave the database unchanged
For every rule violation a service rejects, the suite SHALL verify that the call threw and that the database is unchanged. For every multi-row service operation, the suite SHALL inject a failure partway through and verify that nothing the operation wrote persists.

#### Scenario: Validation rejection persists nothing
- **WHEN** a plan is created or modified with a blank title, an empty exercise list, a blank exercise name, or sets or reps that are not positive integers
- **THEN** the call throws and every table is identical to before the call

#### Scenario: Mid-operation failure rolls back
- **WHEN** a database write fails partway through starting a session, creating, modifying, deleting or reactivating a plan, or deleting a session
- **THEN** the call throws and every table is identical to before the call

### Requirement: Randomized operation sequences keep the invariants
The suite SHALL run seeded random sequences of service calls, valid and invalid, mixing plan, chain and session operations, clock advances and a time-zone change. After each step it SHALL run the consistency check and verify that a rejected step changed nothing.

#### Scenario: Long random sequence
- **WHEN** a sequence of at least 200 random operations runs for each of several fixed seeds
- **THEN** the consistency check passes after every step, and every step that threw left the database unchanged

### Requirement: Data-layer tests are ready for an asynchronous service layer
Database and service tests SHALL await every call, so they keep their meaning when the calls become asynchronous. The suite SHALL include tests that issue service calls concurrently and assert the invariants that interleaving could break: a single in-progress session, a single child per plan, transactions that do not join unrelated operations, and foreign-key enforcement on every connection.

#### Scenario: Concurrent starts
- **WHEN** two sessions are started concurrently with no session in progress
- **THEN** exactly one session exists in progress and the other call is rejected

#### Scenario: Independent transactions
- **WHEN** one operation's transaction fails while an unrelated operation runs
- **THEN** the unrelated operation's writes persist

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
The suite SHALL verify R-INV-4 and R-SES-* across every way of reaching the in-progress session: start, resume, record, complete and discard. It SHALL also cover editing, deleting or reactivating plans of its chain while a session is in progress, including sequences that leave the chain with no active plan.

#### Scenario: Second start refused
- **WHEN** a session is in progress and another start is attempted for any plan
- **THEN** it is rejected and no session is created

#### Scenario: Editing the tracked plan mid-session
- **WHEN** the plan whose session is in progress is modified so that it is cloned
- **THEN** the session stays on the original version, it can still be recorded and completed, and the new version's next session seeds from it once completed

#### Scenario: Chain left without an active plan
- **WHEN** the tracked plan is cloned and the clone is then deleted
- **THEN** the original stays hidden and holds the session, the in-progress session is still reachable, and completing or discarding it keeps every invariant

#### Scenario: In-progress session never changes the home list
- **WHEN** a session is started, recorded and left in progress
- **THEN** every plan card keeps its position, last-tracked date and duration estimate (R-HOME-3)

### Requirement: Plan edits, name resolution and chain history are covered
The suite SHALL verify R-PLAN-CREATE, R-PLAN-MODIFY, R-PLAN-REACTIVATE, R-PLAN-MRU, R-PLAN-ESTIMATE and R-DB-EXERCISE, and chain-scoped history and seeds (R-SES-SEED, R-SES-FEEDBACK, R-SES-HISTORY), over chains of several versions. It SHALL cover how exercise names resolve to identities: trimming, case, internal whitespace, Unicode form, renames and renames back, and names shared with other chains.

#### Scenario: Title-only and tips-only edits do not clone
- **WHEN** only the title, or only an exercise's tips, changes
- **THEN** the plan keeps its id and no new version is created

#### Scenario: History crosses versions but not chains
- **WHEN** two chains share an exercise name and one chain has several versions
- **THEN** seeds, feedback prefill and history for that exercise include every version of the same chain and nothing from the other chain

#### Scenario: Seeds follow the exercise, not the position
- **WHEN** a version reorders its exercises
- **THEN** each exercise's seeds come from that exercise's earlier sets

### Requirement: Local-time behaviour is covered across time zones
The suite SHALL verify R-DB-TIME, R-SES-DAY and R-SES-PROGRESS-READS under several time zones. These SHALL include a zone with DST, a negative offset, a non-whole-hour offset and the largest positive offset. It SHALL cover day and month boundaries, the days on which clocks change, and a change of the device time zone between writing and reading.

#### Scenario: Session just after local midnight
- **WHEN** a session starts at 00:30 local time in a zone ahead of UTC
- **THEN** it is listed on that local day, not on the UTC date

#### Scenario: Clock-change day
- **WHEN** sessions start during the repeated or skipped hour of a DST change
- **THEN** each is listed on the local day it started

### Requirement: Input sanitization from the UI is covered
The suite SHALL verify that every value the UI sends to the service layer is parsed, validated and normalized before it is stored. Invalid input SHALL be blocked with a visible message and SHALL write nothing. This covers form fields, typed weights, slider values, Replay edits and route parameters.

#### Scenario: Malformed form numbers
- **WHEN** the plan form is saved with empty, non-numeric, fractional or negative sets, reps or rest
- **THEN** a message is shown and nothing is persisted

#### Scenario: Malformed route parameters
- **WHEN** a screen is opened with a non-numeric or unknown id, or a malformed date
- **THEN** it shows its not-found message or an alert and writes nothing

### Requirement: Every built screen has UI tests
Every screen marked [built] in SPEC-LLM-v2 §4, the shared Resume card and the §5 components SHALL have tests that render them with the real services, through the app's navigation for screens. The tests SHALL drive them the way a user does, finding elements by accessibility label or visible text, including rapid repeated taps. They SHALL assert what is visible, which navigation happens, what is written to the database, and that screens refresh after data changes made elsewhere. Snapshot tests SHALL NOT be used.

#### Scenario: Interaction reaches the database
- **WHEN** a UI test taps, types or long-presses on a screen
- **THEN** it asserts the screen's visible result and the resulting database state

#### Scenario: Data changed elsewhere is reflected
- **WHEN** a session is completed, discarded, edited or deleted from one screen
- **THEN** every other screen that shows it reflects the change when it is shown again, or at once for screens that stay mounted

#### Scenario: Native-only behaviour is driven by fakes
- **WHEN** a screen depends on the slider, vibration, app foreground state or the volume-down key
- **THEN** the test drives and observes it through a controllable fake and asserts the screen's reaction

### Requirement: Progress-graph time layout and cuts are tested
The chronological placement of sessions on the progress graphs and the cutting of long pauses (R-CMP-GRAPH-10, R-CMP-GRAPH-11) SHALL be tested both as pure units and as rendered graphs. The unit tests SHALL cover the cut rule at its boundaries (the strict limit, the minimum cut, the typical-gap factor, the smallest graph that can cut, first and last gaps, several cuts, cutting turned off). The rendered tests SHALL cover the cut marker, the minimum-cut and period controls of the graphs view, cuts being computed on the plotted sessions only, the selected-date label and dense graphs (R-CMP-GRAPH-12, R-CMP-GRAPH-13).

#### Scenario: The cut rule is exact at its limit
- **WHEN** `layoutTimeline` lays out weekly sessions with a gap of exactly the limit and then one day more
- **THEN** the first gap is not cut and the second is, and a larger minimum cut un-cuts the second

#### Scenario: A cut is drawn under the data
- **WHEN** a graph has a pause that is cut
- **THEN** one dotted gray line is rendered midway between the two sessions around it, before the series, and both series still cross the pause

#### Scenario: The minimum cut changes the graph
- **WHEN** the minimum cut chip is changed in the graphs view
- **THEN** the cut lines of every graph follow the new limit, the plotted sessions and windows are unchanged, and open tooltips close

#### Scenario: Cuts follow the plotted sessions
- **WHEN** the "Include other versions" switch hides a session that bridged a long pause
- **THEN** the pause is cut, and it is not cut again once the switch is back on

#### Scenario: Dense graphs have no cuts
- **WHEN** a graph plots 41 sessions with a long pause
- **THEN** no cut line, tooltip or touch target is rendered, and with exactly 40 sessions they are

### Requirement: Test cases are catalogued
Every test case SHALL be listed in `openspec/changes/add-test-suite/test-catalog.md` (moved next to the tests on archive) with an id, the rule ids it covers, a plain-language description and the reason it exists. Test titles SHALL start with the catalogue id.

#### Scenario: Finding why a test exists
- **WHEN** a developer reads a failing test's title
- **THEN** its catalogue id leads to the description and the reason for the test

### Requirement: Tests are traceable to rule ids
Each test SHALL name, in its title, the SPEC-LLM-v2 rule ids it covers, or the known-bug or spec-gap id it pins. Every `R-DB-*`, `R-INV-*`, `R-PLAN-*` and `R-SES-*` id in SPEC-LLM-v2 §1–§2 SHALL be covered by at least one test.

#### Scenario: Rule coverage audit
- **WHEN** the test titles are searched for each data-layer rule id
- **THEN** every id is found at least once

### Requirement: Known spec violations are tracked as expected failures
A test that encodes SPEC-LLM-v2 behaviour the code violates SHALL be marked as an expected failure. It SHALL name a known-bug id, and that id SHALL have an entry in `guidelines/known bugs` stating the violated rule, the symptom, a reproduction and the test that pins it. The suite SHALL pass while the bug exists, and the test SHALL fail once the bug is fixed.

#### Scenario: Bug present
- **WHEN** the suite runs and the code still violates the rule
- **THEN** the expected-failure test passes as an expected failure and the suite is green

#### Scenario: Bug fixed
- **WHEN** the code is changed so that the rule holds
- **THEN** the expected-failure test is reported as unexpectedly passing, which prompts turning it into a normal test and removing the entry from `guidelines/known bugs`

### Requirement: Spec gaps are pinned by characterization tests
Some behaviour follows SPEC-LLM-v2 as written but looks unintended. Each such spec gap SHALL be listed in `guidelines/known bugs` under its own heading, with an id, and pinned by a normal test that asserts the current behaviour, so that changing it is a deliberate decision.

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

### Requirement: Visual values are checked to live in the theme
The test suite SHALL fail when a file under `src/app` or `src/components` contains a raw colour (hex, `rgb(`, `rgba(`, `hsl(`), a numeric border radius or a numeric font size. The theme file is the only place those values may be written.

#### Scenario: A literal colour is added to a component
- **WHEN** a component under `src/components` is edited to contain `color: "#fff"`
- **THEN** `npm test` fails and names the file and the literal

#### Scenario: A themed value passes
- **WHEN** components reference only theme tokens for colours, radii and font sizes
- **THEN** the check passes
