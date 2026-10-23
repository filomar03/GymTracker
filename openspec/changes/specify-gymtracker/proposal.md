# Proposal

## Why

GymTracker is a greenfield, fully offline gym-tracking app whose entire behavior is
currently described only in a rough baseline brief (`prompt`). The app needs a
durable, normative specification that both human developers and AI agents can
implement from, so the domain rules (plan versioning, invariants, deletion
semantics), the service contracts, and the screen behaviors become testable
contracts instead of prose.

## What Changes

- Introduce the complete behavioral specification for the app as three new
  capabilities, covering:
  - Workout plan model: the version chain, the four model invariants, the
    create/modify/track/soft-delete/hard-delete/reactivate lifecycle, MRU
    ordering, and estimated duration.
  - Workout tracking: session start/completion, the single in-progress session
    rule and its startup/card-tap resolution, per-set reps/weight controls with
    history-seeded weight sliders, sequential rest timers, per-exercise
    feedback, editable recorded values in the session detail screen, and
    cross-version exercise history.
  - Progress and navigation: the screen map, the navbar, home, plan
    view/edit (with drag-to-reorder exercises), progress calendar, day and
    session screens (replay + per-exercise progress graphs with solid lines
    for own-version sessions and dotted lines for the rest of the chain), and
    the service/view contract.
- Establish that all data is local (SQLite); there is no network, no accounts,
  and no sync.

## Capabilities

### New Capabilities

- `workout-plans`: Workout plan domain — version chain, model invariants,
  plan lifecycle (create, modify-as-clone, delete with service-decided soft
  vs hard removal, reactivation), active-plan listing with MRU order, and
  estimated workout duration.
- `session-tracking`: Recording and reviewing workout sessions — starting and
  completing sessions, the single in-progress session rule, set-level reps and
  weight input with history lookup, sequential rest timers, feedback, and
  exercise history pulled across the plan's version chain.
- `progress-and-navigation`: App navigation and the progress area — screen
  map and routes, home screen, plan view/edit screens, progress calendar,
  day screen, session detail screen with replay and per-exercise progress
  graphs, and the view/service layering contract.

### Modified Capabilities

- None (greenfield; no existing specs).

## Impact

- Affected code: the entire `app/` tree (React Native / Expo) to be created
  from scratch, plus the local SQLite schema (`db_schema`) as the storage
  layer and a service layer (workout service, tracking service) between the
  schema and the views.
- Affected specs: three new capability specs under `openspec/specs/`
  (`workout-plans`, `session-tracking`, `progress-and-navigation`) once this
  change is archived.
- Dependencies: TypeScript, React Native, Expo, expo-router, expo-sqlite.
  No backend, no network access.
