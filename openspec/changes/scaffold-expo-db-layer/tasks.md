# Tasks

## 1. Expo scaffold

- [x] 1.1 Scaffold the Expo app with `npx create-expo-app` using the TypeScript
      template in the project root and verify the project files
      (`package.json`, `app.json`, `tsconfig.json`, `App.ts`/`index.ts`) exist
- [x] 1.2 Add `expo-router`, `expo-sqlite`, and `expo-constants` to the project and
      verify `npm install` succeeds and the packages are resolvable in
      `package.json`
- [x] 1.3 Configure the app entry to use expo-router (linking the `app/`
      directory) and verify the app boots and renders a screen when run with
      `npx expo start`

## 2. Route structure (stubs per screen_map)

- [x] 2.1 Create the `app/` route tree exactly matching `screen_map`
      (`(tabs)/workouts`, `(tabs)/progress`, `(tabs)/progress/day`,
      `workouts/create|view|edit|tracking`, `progress/session`, root `index`)
      and verify every listed route file is present
- [x] 2.2 Implement each screen as a minimal stub (renders a title) and verify
      navigation works between all routes in the running app (tab switch, push
      to a detail route, and back)
- [x] 2.3 Set up the two top-level entries (Workouts home, Progress) with the
      navbar layout placeholder and verify both are reachable from the running
      app

## 3. DB types

- [x] 3.1 Define TypeScript `Row` interfaces for all six tables
      (`WorkoutPlan`, `Exercise`, `WorkoutExercise`, `Session`, `SessionExercise`,
      `SessionSet`) matching every column in `db_schema` and verify the types
      compile (`npx tsc --noEmit`)
- [x] 3.2 Type the nullable columns (`WorkoutPlan.parent_id`,
      `Session.ended_at`, `Exercise.tips`, `SessionExercise.feedback`) as
      `T | null` and verify a row with a null nullable field type-checks

## 4. DB schema and connection

- [x] 4.1 Write `schema.ts` with `CREATE TABLE IF NOT EXISTS` DDL for all six
      tables plus the unique `(workout_id, position)` index on `WorkoutExercise`,
      matching `db_schema` exactly, and verify the DDL matches the `db_schema`
      file column-for-column
- [x] 4.2 Implement the `expo-sqlite` connection (`client.ts`) that opens the
      local DB, runs the schema on first use, and exposes `run(sql, params)` and
      `all<T>(sql, params)` helpers; verify the app opens the DB and all six
      tables exist after first access (inspect via a query listing tables)
- [x] 4.3 Enable `PRAGMA foreign_keys = ON` on the connection and verify a
      foreign-key violation (insert a row with a bad `workout_id`) is rejected

## 5. Table-scoped data access

- [x] 5.1 Implement insert/read/update/delete for each of the six tables in
      `repositories.ts` returning typed rows and verify an insert-then-read
      round-trip returns the inserted values for every column for each table
- [x] 5.2 Implement the join reads `getPlanWithExercises` (plan + its
      `WorkoutExercise` rows with exercise name/tips in position order) and
      `getSessionWithSets` (session + `SessionExercise` + `SessionSet`) and
      verify each returns the expected related rows for a seeded dataset
- [x] 5.3 Verify the unique-index rule: inserting a second
      `WorkoutExercise` row with the same `(workout_id, position)` is rejected

## 6. Integration check

- [x] 6.1 Verify end-to-end: the app boots, navigates every route, opens the
      local DB with all six tables present, and a full plan→exercises→session→
      sets round-trip works through the repository layer, all with no network
      access
