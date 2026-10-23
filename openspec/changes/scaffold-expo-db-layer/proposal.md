# Proposal

## Why

GymTracker has a complete behavioral specification (change `specify-gymtracker`)
but no code. Before any screen or service can be built, the project needs a
runnable foundation: an Expo/React Native app scaffold and the local SQLite
database layer (schema, connection management, and low-level CRUD) that the
service layer and the screens will depend on. This change delivers that
foundation so subsequent changes have something to build on.

## What Changes

- Scaffold a new Expo app (TypeScript, Expo SDK 57, expo-router) in the
  project root, matching the route structure in `screen_map` with stub screens
  so the app boots and navigates.
- Implement the **database layer only** — the lowest layer, with no service or
  view logic:
  - An `expo-sqlite` connection manager (open the DB, run the schema
    migration, expose a reusable query helper).
  - The full `db_schema` schema: tables `WorkoutPlan`, `Exercise`,
    `WorkoutExercise`, `Session`, `SessionExercise`, `SessionSet`, with
    primary keys, foreign keys, and the `(workout_id, position)` unique index.
  - Thin, table-scoped data-access functions (insert / read / update / delete
    per table, plus a few join queries the schema implies), returning raw rows.
  - Type definitions (TypeScript interfaces) mirroring each table row.
- Deliberately **out of scope** for this change: the service layer
  (workout/tracking services), all screen UI, and any domain rule enforcement
  (invariants, MRU ordering, deletion propagation). Those belong to later
  changes and will build on this DB layer.

## Capabilities

### New Capabilities

- `app-foundation`: The runnable app skeleton — an Expo/TypeScript app that
  boots, wires up expo-router with the `screen_map` route structure as stub
  screens, and provides the local SQLite database layer (schema, connection
  management, and table-scoped data access with typed row shapes). This is the
  platform on which the plan/session/progress capabilities will later be
  implemented.

### Modified Capabilities

- None. The behavioral capabilities from `specify-gymtracker`
  (`workout-plans`, `session-tracking`, `progress-and-navigation`) are
  implemented by later changes on top of this foundation; this change does not
  change their requirements, only provides the storage and app shell they need.

## Impact

- Affected code: a new `app/` tree (Expo) at the project root, a
  `src/db/` module (schema DDL, connection, data-access functions, row types),
  and project config (`package.json`, `app.json`, `tsconfig.json`,
  `expo-router` setup).
- Affected specs: one new capability spec, `app-foundation`.
- Dependencies: `expo`, `react-native`, `expo-router`, `expo-sqlite`,
  `typescript`. Node v24 / npm available in the environment.
- Note: no Expo-specific skill is installed in this environment; the scaffold
  is produced from standard Expo tooling (`create-expo-app`) and documented
  conventions.
