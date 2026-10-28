# Proposal

## Why

Weight 0 doubles as "not recorded" (R-SES-START writes 0, history filters `weight > 0`), so bodyweight work can't be stored, seeded or graphed. A first-time exercise also needs a separate text-field flow (R-TRK-5) before a set has any weight. Starting every set with a real value and a slider removes the "no value" state entirely. The session detail screen also needs units and a fuller picture of each session.

## What Changes

- **0 is a valid weight everywhere.** Every set has a weight from the moment the session starts: the history seed, or 0 when there is none. `SessionSet.weight` stays NOT NULL; there is no "not recorded" value and no migration (old 0s read as 0). History and seeds count every set, 0 included. The partial switch to nullable weights already in the working tree is undone.
- **Weights are stored rounded to 3 decimals.**
- **BREAKING (tracking UI):** sets without history no longer show a text field. They show a slider with range 0 … 100 starting at 0; the tappable weight label remains the way to type a value (R-TRK-6).
- **Cascade replaces R-TRK-5:** setting the weight of a set without history, by releasing the slider or by typing, records the value for that set and every set without history below it in the same exercise; those sets also take its slider range. Sets with history neither start nor receive a cascade.
- **Complete:** the confirmation no longer checks weights (every set has one); it still warns about rest timers that are neither finished nor skipped.
- **Replay tab:** weights shown as `"<w> kg"` (up to 3 decimals, `"0 kg"` for 0, no `"—"`); feedback at the bottom of the card, nothing when empty; edit mode shows "kg" next to the weight field and a blank weight blocks Save.
- **Graphs tab:** two lines per graph, **blue** = average and **red** = heaviest weight of each session, with a legend and kg tick labels; solid/dotted per plan version applies to both lines.
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md` and `guidelines/db_schema` updated to match.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `session-tracking`: weight entry without history (slider at 0 + cascade instead of a text field), typed weights (0 valid, cascade), completion confirmation (no weight check).
- `service-layer`: session start writes the seed or 0, tracking state always carries a weight and slider bounds, history includes 0 weights, weights are stored to 3 decimals.
- `progress-and-navigation`: Replay view (kg, 0 shown as a weight, feedback placement), Replay editing (blank weight invalid), Graphs view (average and max lines).

## Impact

- Code: `src/services/tracking.ts`, `src/services/types.ts`, `src/app/workouts/tracking/[programId].tsx`, `src/components/tracking-set-row.tsx`, `src/components/replay-view.tsx`, `src/components/graphs-view.tsx`, `src/components/progress-graph.tsx`; a shared weight-formatting helper.
- No schema change, no migration, no new dependency.
- Ordering: the `progress-and-navigation` delta modifies requirements added by `implement-session-detail`, so that change must be archived first. This change also fixes the type errors left by the abandoned nullable-weight follow-up in that change's working tree.
- Behaviour on old databases: sets recorded as 0 by older builds ("not recorded" then) now read as 0 kg in replays, graphs and seeds.
