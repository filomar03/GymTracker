# Design

## Context

Greenfield project. The behavioral spec (`specify-gymtracker`) is complete; there
is no code. This change builds the foundation: an Expo/TypeScript app shell plus
the SQLite database layer. Constraints that shape the approach:

- Fully offline: `expo-sqlite` is the only storage; no backend, no network.
- The route structure is fixed by `screen_map` (source of truth for paths).
- The schema is fixed by `db_schema` (source of truth for tables/columns/keys).
- The service/view layering contract (later change) requires the DB layer to be a
  clean, typed, table-scoped foundation that services can call without
  re-working raw SQL.

## Goals / Non-Goals

**Goals:**
- A bootable Expo app that navigates the full `screen_map` (stubs are fine).
- A reliable DB layer: connection lifecycle, idempotent schema migration,
  typed row types, and table-scoped CRUD + the join reads the schema implies.
- Clean separation so the future service layer sits on top without changing the
  DB layer's contract.

**Non-Goals:**
- No service layer (workout/tracking services), no domain rule enforcement
  (invariants, MRU, deletion propagation), no real screen UI, no tests for
  business logic. Those are later changes.
- No data seeding, no persistence beyond SQLite, no export/import.

## Decisions

### 1. Scaffold with `create-expo-app` (TypeScript, expo-router)
- **Choice:** `npx create-expo-app GymTracker --template blank-typescript` then add
  `expo-router`. Use the `blank-typescript` template to avoid CMA/bare template
  surprises, then wire `expo-router` + the `app/` directory per `screen_map`.
- **Why:** Reproducible, version-pinned scaffold; matches the stated stack
  (Expo SDK 57, expo-router). Alternative: hand-write every config file —
  rejected because it's error-prone and drifts from Expo's defaults.
- **Note:** No Expo skill is installed here; the scaffold is produced from
  standard tooling and documented conventions, not a project-specific skill.

### 2. DB layer as a self-contained `src/db/` module
- **Choice:** One module with four parts:
  - `schema.ts` — DDL strings (the `db_schema` tables as `CREATE TABLE`
    statements) + a migration runner.
  - `client.ts` — owns the single `expo-sqlite` open, exposes `run(sql, params)`
    and `all<T>(sql, params)` helpers.
  - `repositories.ts` — table-scoped functions (`insertPlan`, `getPlan`,
    `updatePlan`, `deletePlan`, etc.) plus the join reads
    (`getPlanWithExercises`, `getSessionWithSets`).
  - `types.ts` — a `Row` interface per table with exact column names/types and
    nullable fields typed as `T | null`.
- **Why:** Keeps raw SQL in one place, gives services a typed API, and makes the
  layer swappable/testable. Alternative: pass raw SQL through to services —
  rejected; it leaks SQL into the domain layer and breaks the layering contract.
- **Layering rule enforced here:** repositories return raw/typed rows only; they
  never compute MRU order, enforce invariants, or decide soft-vs-hard delete.

### 3. Idempotent schema migration on first open
- **Choice:** Run `CREATE TABLE IF NOT EXISTS ...` for each table (plus the
  unique index) on every app start, before any query. No version table.
- **Why:** Simple, offline, and safe to re-run; the schema is static for this
  stage. `CREATE TABLE IF NOT EXISTS` is a no-op when the table already exists,
  so repeated runs are harmless and cheap. Alternative: a migration version
  table — overkill for a v1 static schema; revisit if the schema ever changes.

### 4. Boolean and timestamp storage conventions
- **Choice:** `hidden` stored as `0`/`1` integer (SQLite has no bool); row
  type exposes it as `boolean`. `started_at`/`ended_at` stored as ISO-8601 text
  (per `db_schema` `text`); day attribution is the date portion of `started_at`
  (computed later in the service layer, not here).
- **Why:** Matches the declared schema types and avoids driver-specific type
  surprises.

### 5. Foreign-key behavior
- **Choice:** Enable `PRAGMA foreign_keys = ON` on the connection; declare
  `REFERENCES` per `db_schema`. Deletion of a parent plan cascades to its
  `WorkoutExercise` rows (and, for sessions, to `SessionExercise`/`SessionSet`)
  via `ON DELETE CASCADE` where the schema's intent implies it.
- **Why:** Keeps referential integrity local; the service layer still decides
  *when* to delete (soft vs hard), but the DB guarantees consistency of what's
  removed.

## Risks / Trade-offs

- [Expo SDK 57 / expo-sqlite API differences] → Pin exact package versions in
  `package.json` and verify the `expo-sqlite` open/query API against the
  installed version during implementation; adjust `client.ts` if the API
  differs.
- [Schema drift between `db_schema` and code] → `schema.ts` DDL is the single
  source; keep `db_schema` and `schema.ts` in lockstep and treat `db_schema`
  as authoritative.
- [Stub screens may not reflect final nav (navbar vs tab bar)] → Stubs only
  prove routes resolve; the navbar-vs-tabbar decision is a later UI change.
  Keep stubs minimal so they don't lock in layout.
- [Raw-row leaks into UI later] → The typed `Row` interfaces are the contract;
  services must map them to view models, not hand them to screens.

## Migration Plan

1. Scaffold the Expo app (TypeScript + expo-router) in the project root.
2. Add `src/db/` (`types.ts`, `schema.ts`, `client.ts`, `repositories.ts`).
3. Create the `app/` route tree per `screen_map` with stub screens.
4. Verify: app boots, navigation works, DB opens and all six tables exist, and
   a round-trip insert/read works for each table.
- **Rollback:** The scaffold is additive; removing `app/`, `src/db/`, and the
  config files returns to the pre-change state. No production data is affected
  (greenfield).

## Open Questions

- Exact `expo-sqlite` method names/behavior on the pinned SDK version (confirm
  during implementation; does not change specs or approach).
- Whether stub screens should render a placeholder text or a blank view (cosmetic;
  does not change the route contract).
