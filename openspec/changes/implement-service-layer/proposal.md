# Proposal

## Why

The foundation is in place: the Expo app boots with the stub screen map, and
`src/db/` provides the typed SQLite data layer. The domain behavior is fully
specified by the `specify-gymtracker` specs (`workout-plans`,
`session-tracking`, `progress-and-navigation`) and documented in
`guidelines/SPEC.md`. What is missing is the layer in between: the service
layer (`WorkoutService` and `TrackingService`) that is the only code touching
the database, enforces every domain rule (version chains, the chain invariant,
modify-as-clone, service-decided soft/hard deletion with propagation,
reactivation, MRU ordering, estimated duration, the single in-progress session,
session structure, and history seeding), and returns screen-ready view models
so the stub screens can stay thin.

## What Changes

- Add a service layer under `src/services/`:
  - `WorkoutService` — plan lifecycle: `create`, `modify` (clone vs in-place),
    `delete` (soft vs hard, decided by the service, with invariant-driven
    propagation), deferred hard deletion, `reactivate`, `activePlans` (MRU +
    estimated duration), and plan detail reads.
  - `TrackingService` — session lifecycle: `startSession`, set/feedback
    recording, `completeSession`, `deleteSession` (with deferred hard-delete
    trigger), `sessionInProgress`, day/calendar session reads, session replay,
    and chain-scoped history lookups (`exerciseHistory`, `lastWeightForSet`,
    `lastFeedbackForExercise`).
  - View-model types matching `SPEC.md` section 5 (`PlanCard`, `PlanDetail`,
    `ExerciseBlock`, `TrackingState`, `SessionSummary`, `SessionReplay`,
    `ExerciseProgressPoint`, in-progress session).
- Add a transaction helper to `src/db/client.ts` so multi-statement service
  operations (clone, delete propagation, session mirroring) are atomic.

**Out of scope:** no screen or UI changes (stubs stay as-is), no schema
changes, no data seeding or export/import, no rest-timer or sound
implementation (services expose the timer *data*; screens own the countdown).

## Capabilities

### New Capabilities

- `service-layer`: The service layer between the SQLite data layer and the
  screens — the two services' operation contracts, the domain rules they
  enforce, and the screen-ready view models they return, keeping views free of
  domain logic.

### Modified Capabilities

- None. The behavior being implemented is already specified by the in-flight
  `specify-gymtracker` delta specs; this change adds the service contract, not
  new or altered behavior.

## Impact

- Affected code: new `src/services/` module (`types.ts`, `chain.ts`,
  `workout.ts`, `tracking.ts`) plus one helper in `src/db/client.ts`. Screens
  (`src/app/`) and the DB tables/schema are untouched.
- Affected specs: one new capability spec, `openspec/specs/service-layer/`,
  once this change is archived.
- Dependencies: none new — TypeScript plus the existing `expo-sqlite` layer
  (SDK 58; `withTransactionSync` verified against the installed type
  definitions).
- Follow-up: a later change wires the services into the existing stub screens.
