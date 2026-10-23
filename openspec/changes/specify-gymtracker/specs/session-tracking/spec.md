# Spec Delta

## Purpose

Defines recording and reviewing workout sessions: starting and completing a
session, the single in-progress session rule, per-set reps and weight input
seeded from history, sequential rest timers, per-exercise feedback, and
exercise history pulled across a plan's version chain.

## ADDED Requirements

### Requirement: Session creation
Starting a tracking session SHALL create a Session row linked to the active plan being tracked, with `started_at` set to the start time and `ended_at` NULL. A session's day attribution SHALL be the calendar day of its `started_at`.

#### Scenario: Starting a session
- **WHEN** the user taps a workout card on the home screen
- **THEN** a Session row is created for that plan with `started_at` set and `ended_at` NULL, and the tracking screen is shown

### Requirement: Single in-progress session
At most one Session in the database SHALL have `ended_at` NULL at any time. Starting a new session SHALL be blocked while an in-progress session exists; when the app starts, or when the user taps a workout card while an in-progress session exists, the app SHALL present a choice to resume, complete, or discard the in-progress session.

#### Scenario: Blocked start offers resume/complete/discard
- **WHEN** an in-progress session exists and the user taps a workout card
- **THEN** the app shows a popup offering to resume, complete, or discard the in-progress session, and no new session is started

#### Scenario: Resume continues the existing session
- **WHEN** the user chooses resume
- **THEN** the existing in-progress session is opened on the tracking screen

#### Scenario: Discard removes the in-progress session
- **WHEN** the user chooses discard
- **THEN** the in-progress session and its recorded data are removed and no in-progress session remains

### Requirement: Session structure
A session SHALL contain one SessionExercise per WorkoutExercise of the tracked plan, preserving the plan's exercise order, and each SessionExercise SHALL contain one SessionSet per set of its WorkoutExercise, ordered by `set_idx`. Each SessionSet SHALL record `reps` and `weight`.

#### Scenario: Session mirrors the plan
- **WHEN** a session is started for a plan with exercises [bench, squat] where bench has 3 sets
- **THEN** the session has SessionExercise rows for bench and squat in that order, and bench's SessionExercise has SessionSets for set indices 1..3

### Requirement: Set reps input
For each set, the reps value SHALL start at the target reps defined in the plan's WorkoutExercise and SHALL be adjustable with increment and decrement controls.

#### Scenario: Reps start at the target
- **WHEN** the tracked plan's bench press WorkoutExercise specifies 3 reps per set
- **THEN** each bench press set's reps label starts at 3

### Requirement: Set weight input seeded from history
For each set, the weight input SHALL be a slider initialized to the last weight used for that set index, for the same exercise within the plan's chain, if any exists. If no such history exists, a text input field SHALL be shown instead; a value entered in that field SHALL then be used as if it had been pulled from history. The slider's range SHALL be the seeded value plus or minus 50 percent.

#### Scenario: Slider seeded from history
- **WHEN** the last recorded weight for set 2 of bench press in this plan's chain was 80
- **THEN** set 2's weight slider starts at 80 with a range of 40 to 120

#### Scenario: First-time set uses a text input
- **WHEN** no previous session of this plan's chain recorded a weight for set 2 of bench press
- **THEN** a text input field is shown for set 2's weight, and the entered value is used as if pulled from history

### Requirement: Sequential rest timers
Each set except the last set of an exercise SHALL have a rest timer. A rest timer SHALL start only when its immediately preceding timer has been fully consumed, and a consumed timer SHALL NOT be restartable. When a timer finishes, the app SHALL emit an audible alert.

#### Scenario: Timers run in order
- **WHEN** set 1's rest timer is not yet consumed
- **THEN** set 2's rest timer cannot be started

#### Scenario: Timer finish alerts
- **WHEN** a rest timer reaches zero
- **THEN** the timer's bar shows as exhausted and the app plays a sound

### Requirement: Per-exercise feedback
Each exercise in a session SHALL have a feedback field, prefilled with the feedback recorded for that exercise in the most recent previous session of the plan's chain, if any. The field SHALL be editable, SHALL be clearable with a dedicated button, and SHALL be persisted as-is when the session completes, including the case where the user did not modify it.

#### Scenario: Feedback prefilled from last session
- **WHEN** the last previous session of this plan's chain recorded feedback "felt heavy" for bench press
- **THEN** bench press's feedback field in the new session starts with "felt heavy"

#### Scenario: Unmodified feedback is kept
- **WHEN** the user does not modify a prefilled feedback value
- **THEN** that value is persisted on the SessionExercise when the session completes

### Requirement: Session completion
Completing a session SHALL set the session's `ended_at`. The completion action SHALL verify that all rest timers of the session are consumed and that all sets have recorded reps and weight; if either check fails, the app SHALL ask the user to confirm completion before proceeding.

#### Scenario: Clean completion
- **WHEN** all timers are consumed and all sets have recorded reps and weight
- **THEN** completing the session sets `ended_at` without a confirmation prompt

#### Scenario: Incomplete session asks for confirmation
- **WHEN** a set has no recorded weight or a timer is not consumed
- **THEN** completing the session prompts the user to confirm before the session is finished

### Requirement: Exercise history across the chain
When pulling historical data for an exercise of a plan, the history SHALL include sessions from every plan version in that plan's chain whose WorkoutExercise row references the same `exercise_id`, and SHALL mark each recorded point with the plan version it belongs to so consumers can distinguish the plan's own sessions from the rest of the chain.

#### Scenario: History includes parent versions
- **WHEN** the active tail T and its parent P both contain bench press rows referencing the same Exercise.id, and P has a recorded session for bench press
- **THEN** T's bench press history includes the session recorded under P, marked as belonging to P

#### Scenario: Unrelated plans are excluded
- **WHEN** another plan Q (outside T's chain) also contains an exercise with the same name
- **THEN** Q's sessions are not included in T's exercise history
