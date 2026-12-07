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
- **WHEN** an active plan is saved with a changed exercise list: an exercise added, removed or reordered, or any exercise's sets, reps, RIR target or rest changed
- **THEN** a clone becomes the active tail, the original is hidden, and both versions reference the same exercise identities (each version has its own plan-exercise rows)

#### Scenario: RIR-only change saves as a clone
- **WHEN** an active plan with a tracked session is saved with only one exercise's RIR target changed from 2 to 1
- **THEN** a clone with RIR 1 becomes the active tail, the original is hidden and still reports RIR 2, and the tracked session stays on the original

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
- **THEN** a clone of it is created as a child of the chain's current tail, the clone becomes the active tail with the archived plan's exercises, sets, reps, RIR targets and rest, and the archived plan remains hidden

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
WorkoutService SHALL return screen-ready shapes: a plan card (id, title, estimated duration, last tracked date), a plan detail (id, title, parent information, exercise blocks in position order, whether the viewed plan itself is archived, and whether its parent is archived), and an exercise block (name, tips, sets, reps, rest seconds). The estimated duration SHALL be the median duration of the plan's 10 most recent completed sessions (by start; all of them when it has fewer than 10), where an even count takes the mean of the two middle durations, and the last tracked date the `started_at` of its most recent completed session; each SHALL be absent when the plan has no completed session. A session in progress SHALL NOT count, and a completed session that ended before it started SHALL NOT count either, nor take one of the 10 places.

#### Scenario: Cards carry the estimated duration
- **WHEN** the active plan list is requested
- **THEN** each card contains the plan's title, the median duration of its 10 most recent completed sessions, and the start of its latest completed session, each absent when it has none

#### Scenario: Median resists an outlier
- **WHEN** a plan has three completed sessions of 30, 40 and 300 minutes
- **THEN** its estimated duration is 40 minutes

#### Scenario: Even count takes the middle pair
- **WHEN** a plan has four completed sessions of 30, 40, 50 and 300 minutes
- **THEN** its estimated duration is 45 minutes

#### Scenario: Only the 10 most recent sessions count
- **WHEN** a plan has 12 completed sessions, the two oldest of 120 minutes each and the 10 most recent of 30 minutes each
- **THEN** its estimated duration is 30 minutes

#### Scenario: Unusable and in-progress sessions do not take a place
- **WHEN** a plan has 10 completed sessions of 30 minutes, then a more recent one that ended before it started, then a session in progress
- **THEN** its estimated duration is 30 minutes, computed from those 10 sessions

#### Scenario: Detail exposes the archived parent
- **WHEN** the detail of a plan whose parent is archived is requested
- **THEN** the detail includes the parent's id and title and indicates that the parent is archived

#### Scenario: Detail marks an archived plan
- **WHEN** the detail of an archived plan is requested
- **THEN** the detail indicates that the plan itself is archived, so its view can offer reactivation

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

### Requirement: TrackingService returns tracking view models
TrackingService SHALL return screen-ready shapes: tracking state (per set, the target and current reps, the current weight, whether the set has history, the slider bounds, the set's rest-timer data, and the per-exercise prefilled feedback), session summary (workout title, start time, duration), session replay (recorded sets and feedback per exercise), and the single in-progress session when one exists.

#### Scenario: Tracking state is seeded from chain history
- **WHEN** the tracking state of a plan is requested
- **THEN** each set's seed is the weight of that set index of that exercise in the most recent completed session of the chain (0 included), the slider bounds are the seed plus or minus 50 percent (0 to 100 for a seed of 0 or for a set without history), sets without history are marked as such, and each exercise's feedback is prefilled from the chain's most recent completed session containing it

#### Scenario: Day summaries include the duration
- **WHEN** the sessions of a day are requested
- **THEN** each summary contains the workout title, the start time, and the duration when the session is completed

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

### Requirement: Exercises carry a slider step
Every exercise SHALL have a slider step: a finite number greater than 0, in weight units, defaulting to 0.5. Databases created before this field existed SHALL gain it on first use with 0.5 for every existing exercise, without losing data. The step belongs to the exercise, so every plan using the exercise shares it.

#### Scenario: New exercise defaults to 0.5
- **WHEN** an exercise is created without a slider step
- **THEN** its slider step is 0.5

#### Scenario: Existing database is upgraded
- **WHEN** the app opens a database whose exercises have no slider step
- **THEN** every exercise reads a slider step of 0.5 and all other data is unchanged

### Requirement: Tracking sets expose their slider bounds and step
Each set in the tracking view model SHALL carry the slider minimum, maximum and step that the seeded or unseeded slider rules give for that set's seed and its exercise's slider step.

#### Scenario: Seeded set
- **WHEN** a set has seed 100 and its exercise's slider step is 0.5
- **THEN** its view model has minimum 95, maximum 105 and step 0.5

#### Scenario: Unseeded set
- **WHEN** a set has no history
- **THEN** its view model has minimum 0, maximum 100 and step 1

### Requirement: Plan create and modify carry the slider step
Each exercise block given to plan create or modify SHALL carry a slider step, and plan detail and exercise blocks returned by the service SHALL report it. Create and modify SHALL reject, persisting nothing, a step that is not a finite number greater than 0. A step SHALL be stored on the exercise's shared `Exercise` row, so a changed step applies to every plan using that exercise. A modify whose only change is an exercise's slider step (and/or tips and title) SHALL NOT create a new plan version.

#### Scenario: Step stored on a new exercise
- **WHEN** a plan is created with a new exercise whose slider step is 2.5
- **THEN** the exercise's stored slider step is 2.5 and the plan detail reports 2.5

#### Scenario: Step-only edit does not clone
- **WHEN** an active plan is saved with the same exercises and only one exercise's slider step changed
- **THEN** the plan stays the active tail with no new version, and every plan using that exercise reads the new step

#### Scenario: Invalid step rejected
- **WHEN** a plan is created or modified with a slider step of 0, -1 or NaN
- **THEN** the call fails and nothing is stored

### Requirement: Stored slider step can be looked up by exercise name
The service layer SHALL offer a read that returns the stored slider step of the exercise with a given name (compared after trimming), or nothing when no such exercise exists.

#### Scenario: Existing name
- **WHEN** the step is looked up for " Squat " and an exercise "Squat" has step 2.5
- **THEN** 2.5 is returned

#### Scenario: Unknown name
- **WHEN** the step is looked up for a name no exercise has
- **THEN** nothing is returned

### Requirement: Sets are inserted in order
The service SHALL offer a write that inserts the next set of an exercise of an in-progress session, given the exercise position, the set index, reps (an integer of 0 or more) and weight (a finite number of 0 or more, stored to three decimals). It SHALL accept a set only when every earlier set of the same exercise is already stored, and only for an index within the exercise's set count; otherwise it SHALL fail and write nothing. Sets of other exercises SHALL NOT matter: exercises can be recorded in any order or interleaved. Storing a set that already exists SHALL fail.

#### Scenario: Next set is accepted
- **WHEN** set 1 of the first exercise is stored and set 2 is inserted with 8 reps and 60
- **THEN** set 2 is stored with 8 reps and 60

#### Scenario: Gap is refused
- **WHEN** no set of the first exercise is stored and set 2 is inserted
- **THEN** the call fails and nothing is stored

#### Scenario: Earlier exercise first
- **WHEN** the first exercise has an unstored set and the second exercise's set 1 is inserted
- **THEN** set 1 of the second exercise is stored, and the first exercise's sets are unchanged

#### Scenario: Interleaved exercises
- **WHEN** set 1 of exercise 1, set 1 of exercise 2 and set 2 of exercise 1 are inserted in that order
- **THEN** all three are stored, and completing the session then stores only the remaining sets with 0 reps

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

### Requirement: Every plan chain has a computed colour slot
Each plan chain SHALL have a colour slot, never stored: the rank (0-based) of its root, a plan without a parent, among all roots in the database, hidden ones included, ordered by id. Every version of a chain SHALL have its root's slot. Editing, renaming, archiving, reactivating or deleting a plan whose root stays in the database SHALL NOT change any chain's slot.

#### Scenario: Slots follow the order of the roots
- **WHEN** the database holds roots with ids 1, 4 and 9 (ids 2 and 3 being clones in root 1's chain)
- **THEN** the chains of roots 1, 4 and 9 have slots 0, 1 and 2

#### Scenario: A clone keeps its chain's slot
- **WHEN** a plan with slot 1 is modified as a clone
- **THEN** the new active version has slot 1 and no other chain's slot changes

#### Scenario: Hidden chains keep their slot
- **WHEN** a tracked plan with slot 0 is deleted (hidden, its root kept)
- **THEN** its past sessions still have slot 0 and the other chains keep their slots

#### Scenario: Removing an untracked root shifts later chains
- **WHEN** a never-tracked root plan with slot 1 is deleted and removed from the database, and a later chain had slot 2
- **THEN** that later chain now has slot 1

### Requirement: Plan cards carry their colour slot
Each plan card returned for the home screen SHALL carry its chain's colour slot.

#### Scenario: Card slot
- **WHEN** the active plans are requested and a plan's chain has slot 3
- **THEN** that plan's card carries slot 3

### Requirement: Calendar days carry a session count and a colour slot
The service SHALL offer a read of a calendar month (year and month 1-12, rejected otherwise as for the existing session-days read). It SHALL return each local day of that month on which at least one completed session started, ascending, with the number of those sessions and, when that number is exactly one, the colour slot of that session's chain. A session in progress SHALL NOT count.

#### Scenario: One session
- **WHEN** one completed session of a chain with slot 2 started on 3 March
- **THEN** 3 March is returned with 1 session and slot 2

#### Scenario: Several sessions
- **WHEN** two completed sessions started on 4 March, of the same chain or of different chains
- **THEN** 4 March is returned with 2 sessions and no slot

#### Scenario: In progress ignored
- **WHEN** a session started on 5 March is still in progress and no other session started that day
- **THEN** 5 March is not returned

### Requirement: The last stored set of an exercise can be un-recorded
The service SHALL offer a write that deletes one stored set of the session in progress, given the exercise position and the set index. It SHALL accept only the highest-index stored set of that exercise, so storage stays gap-free. It SHALL fail and write nothing for a session that does not exist or is completed, an unknown exercise, an index outside the exercise's set count, a set that is not stored, or a stored set with a later stored set in its exercise. Other exercises and the session's feedback, start and end SHALL be unchanged.

#### Scenario: Last stored set is deleted
- **WHEN** sets 1 and 2 of the first exercise are stored and set 2 is un-recorded
- **THEN** set 2 is no longer stored, set 1 is unchanged, and set 2 can be stored again with new values

#### Scenario: Earlier set refused
- **WHEN** sets 1 and 2 of the first exercise are stored and set 1 is un-recorded
- **THEN** the call fails and both sets stay stored

#### Scenario: Unstored set refused
- **WHEN** set 2 of the first exercise is not stored and set 2 is un-recorded
- **THEN** the call fails and nothing changes

#### Scenario: Completed session refused
- **WHEN** a completed session's last set of an exercise is un-recorded
- **THEN** the call fails and the session's sets are unchanged

#### Scenario: Other exercises unaffected
- **WHEN** the first and second exercises each have stored sets and the first exercise's last stored set is un-recorded
- **THEN** every set of the second exercise is still stored with its values

### Requirement: Plan exercises carry a RIR target
Every exercise of a plan version SHALL have a RIR (reps in reserve) target: an integer from 0 to 5. It belongs to the plan version's exercise row, not to the shared exercise, so two plans using the same exercise can have different targets. Plan detail exercise blocks and every set of the tracking view model SHALL report the target of their plan exercise.

#### Scenario: Target stored and reported
- **WHEN** a plan is created with an exercise whose RIR target is 1
- **THEN** the plan detail reports RIR 1 for that exercise and every set of it in the tracking state reports a target RIR of 1

#### Scenario: Two plans, same exercise, different targets
- **WHEN** plan A uses "Squat" with RIR 1 and plan B uses "Squat" with RIR 3
- **THEN** plan A's detail reports 1 and plan B's reports 3

### Requirement: RIR target is validated on create and modify
Plan create and modify SHALL reject, persisting nothing and naming the exercise, a RIR target that is missing or not an integer from 0 to 5, whatever the caller.

#### Scenario: Out-of-range or non-integer target rejected
- **WHEN** a plan is created or modified with a RIR target of -1, 6, 1.5, NaN or a missing value
- **THEN** the call fails with a message naming the exercise and nothing is stored

#### Scenario: Bounds accepted
- **WHEN** a plan is created with RIR targets 0 and 5
- **THEN** the plan is stored with those targets

### Requirement: Existing databases gain the RIR target
A database created before the RIR target existed SHALL gain it on first use, every existing plan exercise reading a RIR target of 2, with all other data unchanged. Upgrading again SHALL change nothing, and a fresh database SHALL have the same shape as an upgraded one.

#### Scenario: Existing database is upgraded
- **WHEN** the app opens a database whose plan exercises have no RIR target
- **THEN** every plan exercise reads RIR 2 and all other rows are unchanged

#### Scenario: Upgrade is idempotent
- **WHEN** the upgrade runs on a database that already has the RIR target
- **THEN** nothing changes

### Requirement: Plan input is validated by the service
WorkoutService SHALL reject, before writing anything, any create or modify request whose title is blank, whose exercise list is empty, or in which an exercise has a blank name, sets or reps that are not positive integers, or a rest that is negative or not an integer. A rejected request SHALL throw an error whose message names the problem and SHALL leave the database unchanged, whichever caller made the request.

#### Scenario: Empty exercise list is rejected on create
- **WHEN** a plan is created with a title and no exercises
- **THEN** the service throws an error saying a plan needs at least one exercise and no plan is created

#### Scenario: Empty exercise list is rejected on modify
- **WHEN** an active plan is modified with an empty exercise list
- **THEN** the service throws, the plan keeps its exercises, and no clone is created

#### Scenario: Other invalid values are rejected without writes
- **WHEN** a plan is created with a blank title, or an exercise with zero sets
- **THEN** the service throws and no plan, exercise or plan-exercise row is written

### Requirement: Session replay reports each exercise's settings
Each exercise of a session's replay view model SHALL carry the sets, reps, RIR target and rest of the plan version the session was tracked on.

#### Scenario: Replay of an older version
- **WHEN** a session was tracked with 4 sets of 8 reps and the plan was later changed to 3 sets of 12
- **THEN** its replay reports 4 sets and 8 reps for that exercise
