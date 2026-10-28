# Design

## Context

See proposal.md for motivation; behaviour is in the specs. Current state of the working tree:

- `src/db/schema.ts` has `SessionSet.weight REAL NOT NULL`. An abandoned follow-up in `implement-session-detail` started moving the services to a nullable weight: `startSession` inserts `weight: null`, history and seed queries use `weight IS NOT NULL`, `TrackingSet.weight` and `SessionReplay` sets are `number | null`. It does not typecheck (`tracking.ts:250`, `replay-view.tsx`, `graphs-view.tsx`).
- Kept from that follow-up: `roundWeight` (3 decimals) in `updateSet`, `sliderRange(seed)` (seed × 0.5 … × 1.5, 0 … 100 for 0) shared by the tracking screen, `aggregateHistory` producing `average` and `max` per session, Complete writing pending feedback first.
- The tracking screen keeps `seeds[e][i]` as each set's slider centre; `null` renders the text field (`TrackingSetRow` with `range: null`). `handleWeightChange` implements R-TRK-5 (seed all unseeded sets of the exercise). The slider already calls `onWeightChange` from `onSlidingComplete` only.

## Goals / Non-Goals

**Goals:**
- One weight model: every set always holds a finite weight ≥ 0; no sentinel, no null.
- Remove the text-field path from the tracking row.

**Non-Goals:**
- No schema change or migration; no "touched" tracking for untouched 0s (the Complete prompt about unfinished timers is the safeguard).
- No change to timers, reps, feedback or navigation.

## Decisions

### 1. Seed or 0 written at session start
- **Choice:** `startSession` computes each set's seed (R-SES-SEED, 0 included) and inserts it as the set's weight, 0 when there is none. `getTrackingState` reads the stored weight directly (no seed overlay), and keeps `hasHistory`, `seed` and the slider bounds for every set (bounds `sliderRange(seed ?? 0)`, so 0 … 100 without history). `TrackingSet.weight` and replay set weights go back to `number`. History and seed queries drop the weight filter entirely.
- **Why:** with every row holding a real value, the "untouched seed is recorded on completion" rule becomes trivially true and resume shows exactly what is stored. Alternative: insert 0 everywhere and keep seeding in the view model — rejected, it keeps two sources of truth for the displayed weight.

### 2. Slider centre per set, cascade in the screen
- **Choice:** `seeds[e][i]` becomes `number` (never null): the history seed, else 0. `TrackingSetRow` always renders a slider (`range` non-null); the text-field branch and its prop docs go. `handleWeightChange(e, i, w)`:
  1. new centre for set i = `outsideRange(centre_i, w) ? w : centre_i`;
  2. targets = `[i]`, plus every `j > i` with `!hasHistory` when set i has no history;
  3. each target gets weight `w` and centre = set i's new centre; each changed target is written with `updateSet`.
- **Why:** the cascade is screen-local UI behaviour over values the service already stores, the same split as R-TRK-5 today. Copying the centre is what "they also receive the range" means: an in-range value keeps 0 … 100 for all, an out-of-range typed value re-centres all of them together.

### 3. Writes on release
- **Choice:** unchanged: the slider reports a value only on `onSlidingComplete`; the label commit reports on submit. One release → one write per cascaded set, no write storm during a drag.

### 4. Weight formatting shared by Replay and the graph
- **Choice:** a small helper outside `src/app/` (e.g. `src/utils/weight.ts`, `formatWeight(w)` → up to 3 decimals, trailing zeros trimmed). Replay renders `"<w> kg"`; edit mode puts a "kg" label after the field; the graph's tick labels use it with " kg". Replay's draft weight is `String(weight)`; blank → validation error.
- **Why:** three call sites already disagree (2 decimals in Replay, 1 in the graph).

### 5. Two-line graph
- **Choice:** `GraphPoint` = `{ date, average, max, own }`. y-range spans min(average) … max(max). Red (`#e5484d`) max segments and points are drawn first, blue (`#3c87f7`, the app accent) average on top, so a session whose sets are all equal shows its blue point. Solid/dotted uses the same `own` rule for both series; the viewed session's two points are enlarged. A one-row legend under the title: blue swatch "Average", red swatch "Heaviest".
- **Why:** colours as requested; drawing the average last keeps the line most sessions differ on visible.

## Risks / Trade-offs

- [A forgotten weight on a first-time exercise is saved as 0 and seeds 0 next time] → accepted; the Complete prompt about timers that are neither finished nor skipped catches the common case of an unfinished workout.
- [An in-progress session now contributes its untouched seeds/zeros to history and graphs] → accepted; those are the values shown on the tracking screen and stored in the session.
- [Old databases: sets saved as 0 meaning "not recorded" now read as 0 kg] → no migration by decision; dev databases can be reset.
- [Cascade overwrites values already set on lower sets] → by design: lower unseeded sets follow the set above until edited after it; editing a lower set later only ripples further down.

## Migration Plan

None: no schema change. Archive `implement-session-detail` before this change so the `progress-and-navigation` requirements it modifies exist in the main spec.
