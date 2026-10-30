# service-layer Specification

## Purpose

Defines the service layer between the SQLite data layer and the screens:
WorkoutService and TrackingService own all data access, domain rule
enforcement, and aggregation, and return screen-ready view models so that
views contain no domain logic.

## Requirements

### Requirement: Service layer is the only domain access path
The service layer SHALL be the only code that reads from or writes to the database, and it SHALL perform all domain rule enforcement, aggregation, and mapping to view models. It SHALL expose methods that are trivial to invoke from a hook — a single call returning a ready-to-render result — and screens SHALL consume only those results, performing no queries, sorting, or invariant checks themselves.

#### Scenario: Screen consumes a service result
- **WHEN** a screen needs the active plan list
- **THEN** it calls a single service method that returns ready-to-render plan cards and performs no database access, sorting, or invariant checks itself

#### Scenario: No raw rows leak to views
- **WHEN** a screen needs a plan's exercises
- **THEN** it receives exercise blocks that are ready to render from the service, not raw table rows

### Requirement: WorkoutService owns the plan lifecycle
WorkoutService SHALL expose the plan operations create, modify, delete, reactivate, activePlans, and estimatedDuration, and SHALL enforce the version-chain, chain-invariant, modify-as-clone, shared-exercise-identity, and service-decided deletion rules of `guidelines/SPEC-LLM.md` (R-INV-*, R-PLAN-*). Only the active tail of a chain SHALL be deletable. Reactivating an archived plan that is the tail of its chain (it has no child) SHALL make that plan active again in place, without creating a clone; reactivating an archived plan that has a child SHALL clone it as the new active tail.

#### Scenario: Exercise-list change saves as a clone
- **WHEN** an active plan is saved with a changed exercise list: an exercise added, removed or reordered, or any exercise's sets, reps or rest changed
- **THEN** a clone becomes the active tail, the original is hidden, and both versions reference the same exercise identities (each version has its own plan-exercise rows)

#### Scenario: Title-only change edits in place
- **WHEN** only the title of an active plan changes
- **THEN** the title is updated and no clone is created

#### Scenario: Deleting a session-less tail hard-deletes
- **WHEN** an active tail with no tracked sessions is deleted
- **THEN** the tail and its exercise rows are removed, and session-less hidden ancestors are hard-deleted in turn until an ancestor with a tracked session is reached

#### Scenario: Deleting a tail with sessions hides it
- **WHEN** an active tail with at least one tracked session is deleted
- **THEN** the tail is hidden, its sessions remain, and nothing else in the chain is removed

#### Scenario: Reactivation appends a clone to the chain
- **WHEN** an archived plan that has a child is reactivated
- **THEN** a clone of it is created as a child of the chain's current tail, the clone becomes the active tail, and the archived plan remains hidden

#### Scenario: Reactivating an archived tail un-archives it
- **WHEN** an archived plan that has no child (the tail of its chain, e.g. deleted while it had sessions) is reactivated
- **THEN** that same plan becomes active again with its id, title, exercises, and sessions unchanged, no plan is created, and no other plan of the chain changes

#### Scenario: Reactivating an active plan is refused
- **WHEN** reactivation is requested for a plan that is not archived
- **THEN** it fails with an error and nothing changes

### Requirement: Deferred hard deletion
When a tracked session is removed and that removal leaves a hidden plan unable to satisfy the chain invariant (hidden, with no tracked sessions and no child), the service SHALL hard-delete that plan automatically, propagating upward as the invariant requires, with no further user action.

#### Scenario: Removing the last session unblocks hard deletion
- **WHEN** the last tracked session of a chain is deleted
- **THEN** every hidden plan that now has no tracked sessions and no child is hard-deleted, walking up the chain until an ancestor that has a tracked session remains

### Requirement: WorkoutService returns plan view models
WorkoutService SHALL return screen-ready shapes: a plan card (id, title, estimated duration, last tracked date), a plan detail (id, title, parent information, exercise blocks in position order, whether the viewed plan itself is archived, and whether its parent is archived), and an exercise block (name, tips, sets, reps, rest seconds). The estimated duration SHALL be the average duration of the plan's completed sessions, and the last tracked date the `started_at` of its most recent completed session; each SHALL be absent when the plan has no completed session. A session in progress SHALL NOT count.

#### Scenario: Cards carry the estimated duration
- **WHEN** the active plan list is requested
- **THEN** each card contains the plan's title, the average duration of its completed sessions, and the start of its latest completed session, each absent when it has none

#### Scenario: Detail exposes the archived parent
- **WHEN** the detail of a plan whose parent is archived is requested
- **THEN** the detail includes the parent's id and title and indicates that the parent is archived

#### Scenario: Detail marks an archived plan
- **WHEN** the detail of an archived plan is requested
- **THEN** the detail indicates that the plan itself is archived, so its view can offer reactivation

### Requirement: TrackingService owns the session lifecycle
TrackingService SHALL expose startSession, set and feedback recording, completeSession, deleteSession, sessionInProgress, and session reads, and SHALL enforce the session-creation, single-in-progress-session, and session-structure rules of `guidelines/SPEC-LLM.md` (R-INV-4, R-SES-*). Starting a new session SHALL be refused while any session has no `ended_at`.

#### Scenario: Starting a session mirrors the plan
- **WHEN** a session is started for a plan
- **THEN** a session row is created with `started_at` set and `ended_at` null, one session exercise per plan exercise in position order, and one set row per set carrying the target reps and a weight equal to that set's history seed, or 0 when it has none

#### Scenario: Start is refused while a session is in progress
- **WHEN** a session is started while an in-progress session exists
- **THEN** the start is refused and no new session is created

#### Scenario: Completing a session ends it
- **WHEN** a session is completed
- **THEN** its `ended_at` is set

#### Scenario: Deleting a session removes its recorded data
- **WHEN** a tracked session is deleted
- **THEN** the session and all of its recorded exercise and set data are removed

### Requirement: TrackingService returns tracking view models
TrackingService SHALL return screen-ready shapes: tracking state (per set, the target and current reps, the current weight, whether the set has history, the slider bounds, the set's rest-timer data, and the per-exercise prefilled feedback), session summary (workout title, start time, duration), session replay (recorded sets and feedback per exercise), and the single in-progress session when one exists.

#### Scenario: Tracking state is seeded from chain history
- **WHEN** the tracking state of a plan is requested
- **THEN** each set's seed is the weight of that set index of that exercise in the most recent completed session of the chain (0 included), the slider bounds are the seed plus or minus 50 percent (0 to 100 for a seed of 0 or for a set without history), sets without history are marked as such, and each exercise's feedback is prefilled from the chain's most recent completed session containing it

#### Scenario: Day summaries include the duration
- **WHEN** the sessions of a day are requested
- **THEN** each summary contains the workout title, the start time, and the duration when the session is completed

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

### Requirement: Weights are stored to three decimals
Every weight the service layer writes SHALL be a finite number of zero or more, stored rounded to 3 decimals. Zero SHALL be a recorded weight like any other; there SHALL be no "not recorded" weight value.

#### Scenario: Weight is rounded on write
- **WHEN** a set's weight is recorded as 61.12549
- **THEN** reading the session back gives 61.125

#### Scenario: Zero is recorded
- **WHEN** a set's weight is recorded as 0
- **THEN** reading the session back gives 0 for that set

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

### Requirement: Session timestamps are stored in UTC
A session's start and end times SHALL be stored as UTC ISO-8601 instants and SHALL be handed to screens as those same instants. Any date or time derived from them for the user SHALL be computed in the device's local timezone.

#### Scenario: Start time stored in UTC
- **WHEN** a session is started at 00:30 on 29 October 2026 on a device in UTC+1
- **THEN** its stored start time is 23:30 UTC on 28 October 2026

#### Scenario: Instants returned unchanged
- **WHEN** a screen reads that session's start time
- **THEN** it receives the stored UTC instant, which formats as 00:30 on 29 October in UTC+1

### Requirement: Session day is the local calendar day
The service reads that list the days of a month with sessions and the sessions of a day SHALL group a session by the calendar day of its start time in the device's current timezone, not by the UTC date.

#### Scenario: After midnight ahead of UTC
- **WHEN** on a device in UTC+1 a session started at 00:30 on 29 October (23:30 UTC on 28 October)
- **THEN** 29 October, not 28 October, is among the days returned for October, and the session is returned for 29 October only

#### Scenario: Late evening behind UTC
- **WHEN** on a device in UTC-5 a session started at 23:30 on 28 October (04:30 UTC on 29 October)
- **THEN** it belongs to 28 October

#### Scenario: First of the month
- **WHEN** on a device in UTC+1 a session started at 00:30 on 1 November (23:30 UTC on 31 October)
- **THEN** 1 November is among the days returned for November and no day of October is returned for it

#### Scenario: Day with a clock change
- **WHEN** a session started at 23:30 local time on the day the clocks go back (a 25-hour day)
- **THEN** it belongs to that day, not to the next one
