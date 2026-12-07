# app-foundation Specification

## Purpose

Provides the runnable foundation for GymTracker: an Expo/TypeScript app that
boots and navigates a stub screen map, plus a local SQLite database layer that
stores the full domain schema and exposes typed, table-scoped data access for
later service and screen layers.

## Requirements

### Requirement: App boots and navigates
The application SHALL start without error and SHALL present a navigable route structure matching the `screen_map` file: two top-level entries (Workouts home and Progress) plus the `workouts` (create, view, edit, tracking), `progress` (day, session), and root routes. In this foundation stage each screen MAY be a stub, except the Workouts home screen, the plan creation screen, the plan edit screen, the plan view screen, the tracking screen, the Progress calendar, the day screen, and the session detail screen, which are working screens; every route SHALL resolve to a renderable screen and navigation between them SHALL work.

#### Scenario: App launches to a working home
- **WHEN** the app is launched
- **THEN** it renders the Workouts home screen without crashing and the Progress entry is reachable

#### Scenario: Stub routes resolve
- **WHEN** the user navigates to any route in the `screen_map`
- **THEN** a screen renders for that route (stub content is acceptable) and back navigation returns to the previous screen

### Requirement: Home screen lists active plans
The home screen (Workouts tab) SHALL display all active plans as cards sorted with the longest-untracked plan first: plans with no completed session come first, then plans by the start date of their most recent completed session, oldest first, and each card SHALL show the plan title, the date the plan was last tracked (or "Never tracked" when it has no completed session), and its estimated workout duration written as "N min estimated duration" (or "No duration estimate" when it has no completed session). Only completed sessions SHALL count: a session still in progress SHALL NOT affect a plan's MRU position, its last tracked date, or its duration estimate. The last tracked date SHALL be the start date of the plan's most recent completed session, the same session that determines its MRU position. The Workouts tab's app bar SHALL show the title "Workout plans" and no create action. The list SHALL end with an empty "new plan" card, always last, showing only a centred plus symbol and labelled "Create plan"; tapping it SHALL open plan creation and holding it SHALL do nothing. The visible text inside the screen SHALL not repeat the word "workout". When there are no active plans, the screen SHALL show a vertically centered empty state whose text ("No plans yet.") and create button prompt plan creation; the new-plan card is not shown then.

#### Scenario: Cards are listed least-recently-tracked first
- **WHEN** the home screen is displayed with several active plans, some with completed sessions
- **THEN** the cards are ordered with never-tracked plans first, then by last tracked date ascending, and each card shows the plan title, its last tracked date, and its estimated workout duration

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
- **THEN** the app bar shows the title "Workout plans" and no create action, and no visible text inside the screen repeats the word "workout"

#### Scenario: App-bar create action opens plan creation
- **WHEN** the user taps the create control, which is now the new-plan card at the end of the list rather than a "+" in the app bar
- **THEN** the plan creation screen is shown

#### Scenario: Estimated duration wording
- **WHEN** an active plan's estimate is 12 minutes
- **THEN** its card shows "12 min estimated duration"

#### Scenario: New-plan card is last and opens plan creation
- **WHEN** the home screen lists active plans and the user taps the empty card at the end of the list
- **THEN** the plan creation screen is shown, and the card shows only a plus symbol

#### Scenario: Holding the new-plan card does nothing
- **WHEN** the user holds the new-plan card
- **THEN** no menu or dialog opens and no screen changes

#### Scenario: Empty state when no active plans
- **WHEN** no active plans exist
- **THEN** the screen shows a vertically centered empty state with the text "No plans yet." and a create button, neither of which contains the word "workout", and no new-plan card

### Requirement: Home screen starts tracking from a card
Tapping a plan card SHALL start tracking that plan: a session for the plan is created and the tracking screen is shown. No new session SHALL be started while a session is in progress.

#### Scenario: Card tap starts tracking
- **WHEN** no in-progress session exists and the user taps a plan card
- **THEN** a new session for that plan is started and the tracking screen is shown

#### Scenario: Card tap with in-progress session is blocked
- **WHEN** an in-progress session exists and the user taps a plan card
- **THEN** a choice to resume, complete, or discard the in-progress session is presented and no new session is started

### Requirement: Home screen resolves an in-progress session
While a session is in progress, the home screen and the Progress calendar screen SHALL each show the same compact card titled "Resume", distinct from the plan cards and pinned at the bottom of the screen outside the scrolling content with a clear separation from it, naming the plan being tracked and the time the session was started. The card SHALL be absent when no session is in progress. The card is an addition: it SHALL NOT hide, replace, move, or alter the plan card of the plan being tracked. Tapping the card SHALL open the in-progress session on the tracking screen. Tapping the plan card of the plan being tracked (any version of its chain) SHALL open the in-progress session on the tracking screen directly, on the version it was started on. Holding the card, or tapping the plan card of any other plan, SHALL present a choice to resume, complete, or discard the session; resuming SHALL open the session on the tracking screen, completing SHALL end it, and discarding SHALL, after confirmation, remove the session and its recorded data. The choice presented by holding the card SHALL also offer Edit, which opens the session's detail screen; the choice presented by tapping a plan card SHALL NOT. The choice SHALL NOT be presented automatically when the app starts or the screen gains focus.

#### Scenario: Card shown while a session is in progress
- **WHEN** a session of plan "Push day" is in progress and the home screen is shown
- **THEN** a compact "Resume" card is pinned at the bottom of the screen, separated from the plan list, showing "Push day" and the time the session started

#### Scenario: Plan card stays visible
- **WHEN** plan "Push day" has a session in progress and the home screen is shown
- **THEN** the "Push day" plan card is still listed in its usual position with its usual content, and the "Resume" card is shown in addition to it

#### Scenario: Card on the Progress tab
- **WHEN** a session is in progress and the Progress calendar is shown
- **THEN** the same "Resume" card is pinned at the bottom of the screen; tapping it opens the session on the tracking screen, holding it presents the same choice, and after complete or discard the card disappears and the calendar's highlighted days are current

#### Scenario: Card hidden without a session
- **WHEN** no session is in progress
- **THEN** neither the home screen nor the Progress calendar shows a "Resume" card

#### Scenario: Startup offers resume/complete/discard
- **WHEN** the app is launched while a session is in progress
- **THEN** the home screen shows the "Resume" card, which offers resume by tap and edit/complete/discard by hold, and no choice is presented automatically

#### Scenario: Resume continues the existing session
- **WHEN** the user taps the "Resume" card, or chooses resume in the presented choice
- **THEN** the existing in-progress session is opened on the tracking screen

#### Scenario: Hold shows the choice
- **WHEN** the user holds the "Resume" card
- **THEN** the choice to resume, edit, complete, or discard the in-progress session is presented

#### Scenario: Plan-card tap offers no Edit
- **WHEN** a session of plan "Push day" is in progress and the user taps the card of another plan, "Pull day"
- **THEN** the choice to resume, complete, or discard the in-progress session is presented, without an Edit option

#### Scenario: Tapping the tracked plan's card resumes
- **WHEN** a session of plan "Push day" is in progress and the user taps the "Push day" plan card
- **THEN** the in-progress session is opened on the tracking screen, no choice is presented, and no session is started

#### Scenario: Tracked plan edited during the session
- **WHEN** plan "Push day" was edited while its session is in progress, so its card shows the new version, and the user taps that card
- **THEN** the in-progress session is opened on the tracking screen, on the version it was started on, and no choice is presented

#### Scenario: Edit opens the session detail
- **WHEN** the user holds the "Resume" card and chooses Edit
- **THEN** the session detail screen of the in-progress session is shown over the tabs, and the session stays in progress

#### Scenario: Complete ends the session
- **WHEN** the user chooses complete
- **THEN** the in-progress session is ended and the "Resume" card disappears

#### Scenario: Discard removes the session
- **WHEN** the user chooses discard and confirms
- **THEN** the in-progress session and its recorded data are removed and the "Resume" card disappears

#### Scenario: Card appears after starting a session
- **WHEN** the user starts tracking a plan and then returns to the home screen without completing it
- **THEN** the "Resume" card is shown for that session

### Requirement: Home screen card context menu
Holding a plan card SHALL show a context menu with View, Edit, and Delete actions. View and Edit SHALL navigate to the plan's view and edit screens; Delete SHALL, after user confirmation, remove the plan, which then no longer appears on the home screen.

#### Scenario: Context menu is offered
- **WHEN** the user holds a plan card
- **THEN** a context menu offers View, Edit, and Delete

#### Scenario: Delete removes the plan from home
- **WHEN** the user chooses Delete and confirms
- **THEN** the plan is removed and its card no longer appears on the home screen

### Requirement: Local SQLite database is available
The application SHALL store all data in a local SQLite database on the device, opened through `expo-sqlite`, with no network or remote database access. The database SHALL be created and migrated automatically on first use so the schema is present before any data is written.

#### Scenario: Database initializes on first use
- **WHEN** the data layer is first accessed
- **THEN** the database file exists and all tables from the domain schema are present

#### Scenario: No remote dependency
- **WHEN** the app runs with no network connection
- **THEN** all database reads and writes succeed against the local database

### Requirement: Domain schema is defined
The database SHALL contain the tables `WorkoutPlan`, `Exercise`, `WorkoutExercise`, `Session`, `SessionExercise`, and `SessionSet` with the columns, primary keys, foreign-key references, and the unique `(workout_id, position)` index on `WorkoutExercise` as defined in the project's `db_schema`.

#### Scenario: All tables exist with correct columns
- **WHEN** the schema migration has run
- **THEN** each of the six tables exists with its defined columns and keys

#### Scenario: Constraint is enforced
- **WHEN** a second `WorkoutExercise` row is inserted with the same `(workout_id, position)`
- **THEN** the insert is rejected

### Requirement: Table-scoped data access
The data layer SHALL expose operations to create, read, update, and delete rows for each table, returning data as typed row objects that match the table columns. It SHALL also expose the join reads the schema implies (a plan with its exercises, a session with its exercises and sets), returning only raw data with no domain rule enforcement, sorting, or business logic.

#### Scenario: Insert and read round-trip
- **WHEN** a row is inserted into a table and then read back
- **THEN** the returned object matches the inserted values for every column

#### Scenario: Join read returns related rows
- **WHEN** a plan's exercises are requested
- **THEN** the plan's `WorkoutExercise` rows (with their referenced exercise name and tips) are returned in position order

#### Scenario: Delete removes a row and dependents as defined
- **WHEN** a row is deleted
- **THEN** it is removed from the table and foreign-key-dependent rows are handled per the schema's referential behavior

### Requirement: Typed row shapes
The data layer SHALL define TypeScript types for each table row such that consumers receive typed objects whose fields correspond exactly to the table columns, including correct handling of nullable columns (`parent_id`, `ended_at`, `feedback`, `tips`).

#### Scenario: Nullable fields are represented
- **WHEN** a row with a NULL nullable column (e.g. `Session.ended_at`) is read
- **THEN** the returned typed object represents that field as null/optional rather than as a required value

#### Scenario: Types match columns
- **WHEN** any table row is read
- **THEN** the object's fields and types correspond one-to-one with the table's columns

### Requirement: Focused text fields stay above the keyboard
On every screen that has text fields (tracking, Create plan, Edit plan, and the session Replay in Edit mode), a field gaining focus SHALL be scrolled so that it sits a little above the keyboard. For a multiline field the caret SHALL sit there, following it as the field grows. This SHALL also hold for fields at the end of the content: while the keyboard is open the scrollable area SHALL extend by the keyboard's height, and the extra space SHALL go when it closes. Sticky footers (Complete workout, Save) SHALL keep their place and MAY be covered by the keyboard.

#### Scenario: Typed weight on the last tracking card
- **WHEN** the user taps the weight label of the last exercise's set on the tracking screen and the numeric keyboard opens
- **THEN** the weight field is visible a little above the keyboard

#### Scenario: Feedback field of the last tracking card
- **WHEN** the user taps the feedback field of the last exercise, which sits at the end of the content
- **THEN** the field is visible a little above the keyboard, though the content was too short to scroll that far without the keyboard

#### Scenario: Last exercise row on Create plan
- **WHEN** on Create plan the user taps the rest field of the last exercise row
- **THEN** the rest field is visible a little above the keyboard

#### Scenario: Growing tips field
- **WHEN** on Create or Edit plan the user types several lines into an exercise's tips field
- **THEN** the caret stays visible above the keyboard as the field grows

#### Scenario: Edit plan
- **WHEN** on Edit plan the user taps a field of the last exercise row
- **THEN** that field is visible a little above the keyboard

#### Scenario: Replay edit
- **WHEN** in a session's Replay Edit mode the user taps the feedback field of the last exercise
- **THEN** the field is visible a little above the keyboard

#### Scenario: Keyboard closes
- **WHEN** the keyboard closes
- **THEN** the extra scrollable space is removed and the content stays usable

#### Scenario: Reordering still works
- **WHEN** on Create plan the user drags an exercise row by its handle to a new position
- **THEN** the rows reorder as before, without the scroll view taking over the drag

### Requirement: Plan cards show their colour mark
Each plan card on the home screen SHALL show a filled circle 16 dp across in its plan chain's colour (the same colour its single-session days have on the Progress calendar) near the card's top-right corner: 24 dp in from the card's right edge, centred on the title's first line, without moving or covering the card's title and details. The circle SHALL be decorative: screen readers SHALL NOT announce it, and the card's tap and hold SHALL be unchanged.

#### Scenario: Card matches the calendar
- **WHEN** the home screen lists a plan whose chain has slot 2, and a day's only session belongs to that chain
- **THEN** the card's top-right circle and that calendar day have the same colour

#### Scenario: Different plans, different colours
- **WHEN** the home screen lists plans whose chains' slots differ modulo 7 (for example slots 0, 1 and 2)
- **THEN** each card's circle has a different colour; plans whose slots are equal modulo 7 (for example 0 and 7, hidden chains taking slots too) share a colour

#### Scenario: Not announced
- **WHEN** a screen reader focuses a plan card
- **THEN** it reads the title and details only, with no mention of the circle

#### Scenario: Circle size and place
- **WHEN** the home screen lists a plan card
- **THEN** its circle is 16 dp across, 24 dp from the card's right edge and centred on the title's first line

#### Scenario: Long title stays clear
- **WHEN** a plan's title is long enough to reach the right side of its card
- **THEN** the title wraps before the circle and never runs under it

### Requirement: Pushed screens slide across the full width
Every screen pushed on top of another SHALL enter by sliding horizontally across the full width of the screen from the right, and SHALL leave the same way in reverse when it is closed. On Android it SHALL NOT use the system's short-distance, fading push.

#### Scenario: Opening a screen from a tab
- **WHEN** the user taps a plan card, or a calendar day with one session
- **THEN** the new screen slides in from the right across the full width

#### Scenario: Opening the day screen inside the Progress tab
- **WHEN** the user taps a calendar day with two or more sessions
- **THEN** the day screen slides in from the right above the tab bar, which stays in place

#### Scenario: Going back
- **WHEN** the user goes back from a pushed screen
- **THEN** it slides out to the right and the screen below is shown

### Requirement: Pushed screens do not arrive blank
The session, plan view and tracking screens SHALL have their stored data from their first frame, so that none of them slides in as an empty screen. Each SHALL still reload when the user returns to it, and a load failure or a missing record SHALL be reported as before.

#### Scenario: Opening a screen
- **WHEN** the user opens a session, a plan view or the tracking screen
- **THEN** the screen is not blank at any point of the slide

#### Scenario: Returning to a screen
- **WHEN** data changes on a deeper screen and the user goes back
- **THEN** the screen shows the new data

#### Scenario: Load failure on opening
- **WHEN** the data cannot be read as the screen opens
- **THEN** the same error dialog as before is shown, once
