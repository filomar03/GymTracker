## MODIFIED Requirements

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
