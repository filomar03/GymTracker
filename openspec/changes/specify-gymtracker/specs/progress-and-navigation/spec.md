# Spec Delta

## Purpose

Defines the app's navigation and screens: the route map, the home screen,
plan view and edit screens, the progress area (calendar, day, session detail
with replay and per-exercise progress graphs), and the contract that keeps
views thin by delegating all logic to the service layer.

## ADDED Requirements

### Requirement: Navigation structure
The app SHALL expose two top-level entries, Workouts (home) and Progress, rendered in a **navbar** (not a tab bar). All routes SHALL follow the screen map: `(tabs)/workouts/index`, `(tabs)/workouts/_layout`, `(tabs)/progress/index`, `(tabs)/progress/_layout`, `(tabs)/progress/day/[date]`, `(tabs)/_layout`, `workouts/create`, `workouts/view/[programId]`, `workouts/edit/[programId]`, `workouts/tracking/[programId]`, `progress/session/[sessionId]`, and a root `index`. The route list in the `screen_map` file is the source of truth for paths.

#### Scenario: The two entries are shown in a navbar
- **WHEN** the app is opened
- **THEN** a navbar offers the Workouts and Progress entries and no other top-level entries exist

### Requirement: Service and view layering
Views and view models SHALL interact with the domain only through service-layer methods that are trivial to invoke from a hook — i.e., a simple call that returns a ready-to-render result — and the services SHALL perform all data access, rule enforcement, and aggregation so that views contain no domain logic. The service implementation itself MAY be non-trivial internally; "trivial" describes the call contract, not the implementation complexity.

#### Scenario: Views call service methods with a simple contract
- **WHEN** a view needs the active plan list
- **THEN** it calls a single service method that returns the ready-to-render list, and the view performs no queries, sorting, or invariant checks itself

### Requirement: Home screen
The home screen (Workouts tab) SHALL display all active plans as cards sorted in MRU order, each card showing the plan title and the estimated workout duration. The screen SHALL provide a button to create a new workout plan. Tapping a card SHALL start tracking that plan (subject to the single in-progress session rule). Holding a card SHALL show a context menu with View, Edit, and Delete actions, which navigate to the corresponding screens or perform the deletion.

#### Scenario: Card tap starts tracking
- **WHEN** no in-progress session exists and the user taps a plan card
- **THEN** a new session for that plan starts and the tracking screen is shown

#### Scenario: Card context menu
- **WHEN** the user holds a plan card
- **THEN** a context menu offers View, Edit, and Delete, each pushing the corresponding screen or performing the deletion

### Requirement: Plan creation
The create screen SHALL let the user create a new workout plan (a new chain root) with a title and an exercise list, and exercises SHALL be reorderable by dragging. The new plan SHALL be active and appear on the home screen.

#### Scenario: New plan appears on home
- **WHEN** the user saves a new plan from the create screen
- **THEN** the plan is active (hidden false, parent_id NULL) and its card appears on the home screen

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise in the create screen's exercise list
- **THEN** the exercise moves to the dropped position and the plan is saved with the new order

### Requirement: Plan view screen
The view screen SHALL show the plan title, a link under the title to the plan's parent (if the plan has one), and one exercise block per exercise in the plan's order. An exercise block SHALL show the exercise name, tips, sets, reps, and rest. When the viewed plan's parent is hidden (archived), the view screen SHALL offer a way to reactivate that parent, which clones the parent as a child of the chain's current tail.

#### Scenario: View shows parent link
- **WHEN** the viewed plan P' has parent P
- **THEN** the screen shows a link under the title to P

#### Scenario: Archived parent can be reactivated from the view
- **WHEN** the parent P of viewed plan P' is hidden and the user uses the reactivation control
- **THEN** a clone of P is created as a child of the chain's current tail and becomes the new active tail

### Requirement: Plan edit screen
The edit screen SHALL present the same content as the view screen with every field editable, and exercises SHALL be reorderable by dragging. Saving SHALL modify the plan per the modify-as-clone rule: when the exercise list (members or order) changes, a clone is created and the original is hidden; when only the title changes, the plan is updated in place.

#### Scenario: Exercise-list change saves as a clone
- **WHEN** the user edits a plan's exercise list and saves
- **THEN** a clone of the plan with the edited exercise list becomes the active tail and the original plan is hidden

#### Scenario: Title-only change saves in place
- **WHEN** the user changes only the title and saves
- **THEN** the plan's title is updated and no clone is created

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise in the edit screen's exercise list
- **THEN** the exercise moves to the dropped position and the plan is saved with the new order

### Requirement: Tracking screen
The tracking screen SHALL present each exercise of the tracked plan as a non-editable exercise block containing, per set, the exercise tips, a reps label with increment/decrement controls, and a weight control (history-seeded slider or text input per the weight-seeding rule). Each set except the last SHALL have a rest timer per the sequential-timer rule. Each exercise SHALL have a feedback field per the feedback rule. A complete button at the bottom SHALL finish the session per the completion rule.

#### Scenario: Tracking screen layout
- **WHEN** the user is tracking a plan
- **THEN** each exercise is shown as a block whose sets show tips, adjustable reps, and a weight control, and the last set of each exercise has no rest timer

### Requirement: Progress screen
The Progress tab SHALL show a date picker defaulting to the current date and a month calendar for the selected date laid out as a grid of day circles. Days with at least one session SHALL be highlighted and clickable, and tapping one SHALL open the day screen for that date.

#### Scenario: Highlighted days open the day screen
- **WHEN** a day has recorded sessions and the user taps its circle
- **THEN** the day screen for that date is shown

### Requirement: Day screen
The day screen SHALL show the sessions recorded on that date. If exactly one session was recorded that day, the session detail screen SHALL be shown automatically. Otherwise the sessions SHALL be listed as cards, each showing the workout title, start time, and duration, and tapping a card SHALL open the corresponding session detail screen.

#### Scenario: Single session auto-opens
- **WHEN** the day has exactly one session
- **THEN** the session detail screen for that session is shown without an intermediate list

#### Scenario: Multiple sessions are listed
- **WHEN** the day has two or more sessions
- **THEN** each is shown as a card with workout title, start time, and duration, and tapping one opens its session detail screen

### Requirement: Session detail screen
The session detail screen SHALL have two tabs. Tab 1 SHALL be a replay of the session: the plan's exercises in order, showing the recorded sets (reps, weight) and the recorded feedback, in a view-style layout. Tab 1 SHALL include an edit button that makes the recorded fields (set reps, set weight, feedback) editable, and saving SHALL update the session's recorded data. Tab 2 SHALL show, for each exercise in the session, a graph of that exercise's progress built from all recorded sessions of the same exercise in the plan's chain, rendered with SVG inside a list view whose scroll events bubble up so the list feels scrollable. The graph SHALL draw a solid line for recorded sessions of the session's own plan version and a dotted line for recorded sessions from the rest of the chain.

#### Scenario: Replay tab shows recorded values
- **WHEN** the user opens tab 1 of a completed session
- **THEN** each exercise block shows the weights, reps, and feedback actually recorded for that session

#### Scenario: Replay values can be edited
- **WHEN** the user taps the edit button in tab 1 and changes a recorded set weight or feedback
- **THEN** the session's SessionSet or SessionExercise rows are updated with the new values

#### Scenario: Graph tab shows per-exercise history with line styles
- **WHEN** the user opens tab 2 of a completed session
- **THEN** each exercise in the session has an SVG graph whose solid line covers the sessions of the session's own plan version and whose dotted line covers the sessions from the rest of the chain
