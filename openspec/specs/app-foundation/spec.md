# app-foundation Specification

## Purpose

Provides the runnable foundation for GymTracker: an Expo/TypeScript app that
boots and navigates a stub screen map, plus a local SQLite database layer that
stores the full domain schema and exposes typed, table-scoped data access for
later service and screen layers.

## Requirements

### Requirement: App boots and navigates
The application SHALL start without error and SHALL present a navigable route
structure matching the `screen_map` file: two top-level entries (Workouts home
and Progress) plus the `workouts` (create, view, edit, tracking), `progress`
(day, session), and root routes. In this foundation stage each screen MAY be a
stub, but every route SHALL resolve to a renderable screen and navigation
between them SHALL work.

#### Scenario: App launches to a working home
- **WHEN** the app is launched
- **THEN** it renders the Workouts home screen without crashing and the Progress entry is reachable

#### Scenario: Stub routes resolve
- **WHEN** the user navigates to any route in the `screen_map`
- **THEN** a screen renders for that route (stub content is acceptable) and back navigation returns to the previous screen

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
