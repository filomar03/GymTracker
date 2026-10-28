# Spec Delta

## ADDED Requirements

### Requirement: Home screen lists active plans
The home screen (Workouts tab) SHALL display all active plans as cards sorted in MRU order, most recently trained first, and each card SHALL show the plan title, the date the plan was last tracked (or "Never tracked" when it has no completed session), and its estimated workout duration (or "No duration estimate" when it has no completed session). Only completed sessions SHALL count: a session still in progress SHALL NOT affect a plan's MRU position, its last tracked date, or its duration estimate. The last tracked date SHALL be the start date of the plan's most recent completed session, the same session that determines its MRU position. The Workouts tab's app bar SHALL show the title "Workout plans" and a create action rendered as a "+" symbol; tapping it SHALL open plan creation. The visible text inside the screen SHALL not repeat the word "workout". When there are no active plans, the screen SHALL show a vertically centered empty state whose text ("No plans yet.") and create button prompt plan creation.

#### Scenario: Cards are listed in MRU order
- **WHEN** the home screen is displayed with several active plans, some with completed sessions
- **THEN** the cards are ordered most-recently-trained first and each card shows the plan title, its last tracked date, and its estimated workout duration

#### Scenario: Plan without sessions shows no duration
- **WHEN** an active plan has no completed sessions
- **THEN** its card shows the title and "No duration estimate" in place of the estimated duration

#### Scenario: Card shows the last tracked date
- **WHEN** an active plan's most recent completed session started on 21 October
- **THEN** its card shows 21 October as the date the plan was last tracked

#### Scenario: Never-tracked plan shows no last tracked date
- **WHEN** an active plan has no completed session
- **THEN** its card shows "Never tracked" in place of the last tracked date

#### Scenario: Session in progress does not count
- **WHEN** a session of a plan is in progress and the user returns to the home screen
- **THEN** the plan's card keeps the MRU position, last tracked date, and duration estimate it had before the session started (for a plan with no completed session: "Never tracked" and "No duration estimate")

#### Scenario: App bar is titled "Workout plans"
- **WHEN** the home screen is displayed
- **THEN** the app bar shows the title "Workout plans" and a "+" create action, and no visible text inside the screen repeats the word "workout"

#### Scenario: App-bar create action opens plan creation
- **WHEN** the user taps the "+" create action in the app bar
- **THEN** the plan creation screen is shown

#### Scenario: Empty state when no active plans
- **WHEN** no active plans exist
- **THEN** the screen shows a vertically centered empty state with the text "No plans yet." and a create button, neither of which contains the word "workout"

### Requirement: Home screen starts tracking from a card
Tapping a plan card SHALL start tracking that plan: a session for the plan is created and the tracking screen is shown. No new session SHALL be started while a session is in progress.

#### Scenario: Card tap starts tracking
- **WHEN** no in-progress session exists and the user taps a plan card
- **THEN** a new session for that plan is started and the tracking screen is shown

#### Scenario: Card tap with in-progress session is blocked
- **WHEN** an in-progress session exists and the user taps a plan card
- **THEN** a choice to resume, complete, or discard the in-progress session is presented and no new session is started

### Requirement: Home screen resolves an in-progress session
When the app starts with an in-progress session, or when the user taps a workout card while one is in progress, the app SHALL present a choice to resume, complete, or discard the in-progress session. Resuming SHALL open the in-progress session on the tracking screen; completing SHALL end the session; discarding SHALL remove the session and its recorded data.

#### Scenario: Startup offers resume/complete/discard
- **WHEN** the app is launched and a session is in progress
- **THEN** the choice to resume, complete, or discard the in-progress session is presented

#### Scenario: Resume continues the existing session
- **WHEN** the user chooses resume
- **THEN** the existing in-progress session is opened on the tracking screen

#### Scenario: Complete ends the session
- **WHEN** the user chooses complete
- **THEN** the in-progress session is ended

#### Scenario: Discard removes the session
- **WHEN** the user chooses discard
- **THEN** the in-progress session and its recorded data are removed and no in-progress session remains

### Requirement: Home screen card context menu
Holding a plan card SHALL show a context menu with View, Edit, and Delete actions. View and Edit SHALL navigate to the plan's view and edit screens; Delete SHALL, after user confirmation, remove the plan, which then no longer appears on the home screen.

#### Scenario: Context menu is offered
- **WHEN** the user holds a plan card
- **THEN** a context menu offers View, Edit, and Delete

#### Scenario: Delete removes the plan from home
- **WHEN** the user chooses Delete and confirms
- **THEN** the plan is removed and its card no longer appears on the home screen

## MODIFIED Requirements

### Requirement: App boots and navigates
The application SHALL start without error and SHALL present a navigable route structure matching the `screen_map` file: two top-level entries (Workouts home and Progress) plus the `workouts` (create, view, edit, tracking), `progress` (day, session), and root routes. In this foundation stage each screen MAY be a stub, except the Workouts home screen, the plan creation screen, the plan edit screen, the plan view screen, and the tracking screen, which are working screens; every route SHALL resolve to a renderable screen and navigation between them SHALL work.

#### Scenario: App launches to a working home
- **WHEN** the app is launched
- **THEN** it renders the Workouts home screen without crashing and the Progress entry is reachable

#### Scenario: Stub routes resolve
- **WHEN** the user navigates to any route in the `screen_map`
- **THEN** a screen renders for that route (stub content is acceptable) and back navigation returns to the previous screen
