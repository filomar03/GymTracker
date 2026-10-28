# Design

## Context

The foundation exists: stub screens per `screen_map` plus the `src/db/` data
layer (`client.ts`, `schema.ts`, `types.ts`, `repositories.ts`) with typed row
interfaces, a join read per the schema, and sync `expo-sqlite` access (SDK 58,
package 58.0.13). The normative behavior is specified by `guidelines/SPEC-LLM.md` and
documented for humans in `guidelines/SPEC.md` sections 4–7 (service tables,
view-model inventory, global rules). See proposal.md for
motivation.

Constraints that shape the approach:

- The layering contract: screens must be thin; all data access, rule
  enforcement, and aggregation live in the service layer
  (`progress-and-navigation` "Service and view layering", SPEC §7.9).
- The DB layer contract: repositories return raw typed rows only and never
  enforce domain rules, so all rule logic is new code in `src/services/`.
- Multi-statement operations (clone, delete propagation, session mirroring)
  must be atomic or the chain invariant (I1) can be left broken mid-write.
- `SessionSet.weight` is `NOT NULL` in the schema, but a freshly started
  session has no recorded weights yet.

## Goals / Non-Goals

**Goals:**
- `WorkoutService` and `TrackingService` implementing every domain rule of the
  `workout-plans` and `session-tracking` specs, plus the chain-scoped history
  and read queries the screens need.
- View models with pinned TypeScript field lists matching the SPEC §5
  inventory, ready to render from a hook with no further mapping.
- Atomic multi-statement operations.

**Non-Goals:**
- No screen or UI changes — the stub screens stay as-is; wiring screens to
  services is a later change.
- No schema changes, no data seeding, no export/import.
- No rest-timer countdown or sound implementation — services expose timer
  *data* (rest duration, set order, last-set flag); screens own the countdown
  and the alert.
- No business-logic test suite; verification is typecheck + lint + a manual
  sanity pass (same posture as the scaffold change).

## Decisions

### 1. Functional modules under `src/services/`, matching the `src/db` style
- **Choice:** Four files: `types.ts` (view-model interfaces), `chain.ts`
  (shared chain helpers), `workout.ts` (WorkoutService), `tracking.ts`
  (TrackingService). Plain exported functions, not classes.
- **Why:** Consistent with the existing `src/db` functional style; "trivial to
  invoke from a hook" is the call contract (SPEC §7.9), so a per-hook class
  instance buys nothing. Alternative: one class per service — rejected as
  ceremony for a single-device, single-connection app.

### 2. Shared chain helpers in `chain.ts`
- **Choice:** Both services need the same chain reasoning, so `chain.ts` owns:
  - `getChain(planId)` — the full chain in root→tail order (walk `parent_id`
    up to the root, then walk children down; the tail is the member with
    `hidden = false`).
  - `getTail(planId)` — the chain's active tail.
  - `getPlanSessions(planId)` / `getLatestSessionPerPlan(planIds)` — for
    invariant checks, MRU ordering, and durations.
  - `estimateDurationSeconds(sessions)` — the shared average-duration helper
    (SPEC §4.1/4.2 "shared helper").
- **Why:** Duplicated chain walking in two services would drift and
  re-implement I1 in two places. Alternative: each service does its own
  walks — rejected.

### 3. Atomicity via a `transaction` helper in `src/db/client.ts`
- **Choice:** Add `transaction(fn: (db: SQLiteDatabase) => void): void`
  implemented with `db.withTransactionSync`, which commits on success and rolls
  back on throw. All multi-statement service operations (modify-as-clone,
  delete + propagation, deferred hard delete, start-session mirroring,
  discard) run inside one such transaction.
- **Why:** A crash between "hide old tail" and "insert clone" would leave a
  chain with two active plans; a partial delete would violate I1. Verified
  against the installed `expo-sqlite` type definitions (`SQLiteDatabase.
  withTransactionSync(task: () => void)` exists in 58.0.13). Alternative:
  async `withTransactionAsync` — rejected because the whole `src/db` layer is
  sync; mixing async into the client would force re-working `repositories.ts`.
- **Note:** single-statement reads/writes stay on the plain `run`/`all`/`get`
  helpers; only multi-statement sequences use the transaction.

### 4. Dates and day attribution
- **Choice:** `started_at`/`ended_at` stay ISO-8601 text. "Now" is
  `new Date().toISOString()`. Day attribution is the first 10 characters
  (`YYYY-MM-DD`) of `started_at` (SPEC §7.2). Durations are
  `(Date.parse(ended_at) - Date.parse(started_at)) / 1000` seconds; only
  completed sessions count toward estimates.
- **Why:** Matches the scaffold's storage conventions and the schema's text
  date columns; lexicographic comparison of ISO text is correct for ordering.

### 5. MRU ordering
- **Choice:** `getActivePlans` fetches the max `started_at` of the completed
  sessions per active plan in SQL (one aggregate query) and sorts in JS:
  completed sessions present, latest `started_at` descending, ties by `id`
  ascending; plans with no completed session last, by `id` ascending
  (SPEC-LLM R-PLAN-MRU). A session in progress does not count (narrowed by
  `implement-home-screen`).
- **Why:** Dataset is tiny (a personal gym app); keeping the sort in JS keeps
  the rule in one readable place next to the code that enforces it.
  Alternative: pure SQL `ORDER BY` with a `COALESCE` — rejected as less
  readable for a two-tier ordering.

### 6. View models with pinned field lists (`types.ts`)
- **Choice** (the SPEC §5 inventory, made concrete):
  - `PlanCard { id: number; title: string; estimatedDurationSeconds?: number }`
  - `ExerciseBlock { name: string; tips?: string | null; sets: number; reps: number; restSecs: number }`
  - `PlanDetail { id: number; title: string; parent: { id: number; title: string } | null; exercises: ExerciseBlock[]; archived: boolean; canReactivateParent: boolean }` (`archived` added by `implement-workout-view`)
  - `TrackingState { plan: { id: number; title: string }; exercises: TrackingExercise[] }` with
    `TrackingExercise { name: string; tips?: string | null; feedback: string | null; sets: TrackingSet[] }` and
    `TrackingSet { setIdx: number; targetReps: number; reps: number; hasHistory: boolean; sliderMin?: number; sliderMax?: number; restSecs: number; isLast: boolean }`
    (`hasHistory` false ⇒ the screen renders a text input instead of a slider;
    `restSecs`/`isLast` are the timer *data* — the countdown state is screen-side.)
  - `SessionSummary { id: number; workoutTitle: string; startedAt: string; durationSeconds?: number }`
  - `SessionReplay { workoutTitle: string; exercises: { name: string; feedback: string | null; sets: { setIdx: number; reps: number; weight: number }[] }[] }`
  - `ExerciseProgressPoint { planVersionId: number; date: string; setIdx: number; reps: number; weight: number }` (graph data; solid vs dotted line is decided screen-side from `planVersionId`)
  - `InProgressSession { id: number; planId: number; planTitle: string; startedAt: string }`
- **Why:** SPEC §5 lists these as "the required inventory" and defers exact
  field lists to design; pinning them here is the only place they can be
  settled without touching the specs.

### 7. Unrecorded weight sentinel
- **Choice:** When a session starts, every `SessionSet` row is created with
  `reps` = the plan's target reps and `weight = 0`. `weight = 0` is the
  "not yet recorded" sentinel; `recordSet`/`editSet` overwrite it. The
  completion gate treats `weight = 0` as unrecorded.
- **Why:** `SessionSet.weight` is `NOT NULL`, so a started session needs a
  value before any user input; 0 is the natural sentinel and is consistent
  with "all sets have recorded reps and weight" being the completion check.
  Trade-off: a genuine 0 kg entry (e.g., bodyweight) is indistinguishable —
  accepted as an edge case out of scope for v1 (see Risks).

### 8. Exercise row reuse
- **Choice:** When `create`/`modify` build a plan's exercises, an existing
  `Exercise` row with the same `name` (exact match) is reused; otherwise a new
  row is inserted. Cloning always reuses the source plan's `exercise_id`
  values verbatim (workout-plans "Exercise identity is shared across the
  chain").
- **Why:** Keeps exercise identity stable for chain history and avoids
  duplicate Exercise rows for the same exercise name. Name-based reuse across
  different chains is harmless because all history matching is chain-scoped by
  `exercise_id`.

### 9. Error handling
- **Choice:** Service methods throw a descriptive `Error` on contract
  violations: starting a session while one is in progress, deleting or
  modifying a plan that is not the active tail, reactivating a plan that is
  not archived. Screens surface the message; no domain logic moves into views.
- **Why:** The layering contract forbids views from enforcing rules; throwing
  keeps the rule in exactly one layer. Alternative: return `{ error }`
  result objects — rejected; call-site noise for a single-user offline app.

## Risks / Trade-offs

- [Weight-0 sentinel vs a real 0 kg entry] → Documented as a v1 edge case; a
  future schema change (nullable weight or a separate "recorded" flag) would
  fix it, but that is a schema change out of scope here.
- [The product spec moved to `guidelines/SPEC-LLM.md`] → This change's spec
  references the former `specify-gymtracker` requirement names; their
  current wording is the matching rules of `SPEC-LLM.md` (R-PLAN-*, R-SES-*).
- [Sync transactions block the JS thread] → Acceptable: operations touch at
  most a handful of tables on a personal device; the async API was considered
  and rejected to keep the `src/db` layer uniform.
- [Chain walking assumes the unique `parent_id` index] → The DB schema
  enforces it; a corrupted DB violating the index would make `getChain`
  ambiguous. Not mitigated beyond the schema constraint (offline, single
  writer).

## Migration Plan

1. Add the `transaction` helper to `src/db/client.ts`.
2. Add `src/services/types.ts`, then `chain.ts`.
3. Implement `workout.ts`, then `tracking.ts` (both consume the helpers).
4. Verify: `npx tsc --noEmit`, `npx expo lint`, and a manual sanity pass of
   the create/modify/delete/reactivate and start/complete/discard flows via a
   script or the dev console (no UI wiring in this change).
- **Rollback:** the service layer is additive — deleting `src/services/` and
  the `transaction` helper returns to the post-scaffold state; no data or
  schema is touched.

## Open Questions

- None blocking. The weight-0 sentinel is the only deliberate edge-case
  acceptance; it is recorded in Risks and does not change the specs.
