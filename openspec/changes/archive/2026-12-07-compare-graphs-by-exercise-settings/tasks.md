# Tasks

## 1. Data

- [x] 1.1 Return each history row's sets, reps, RIR and rest from `getExerciseHistory`, and each replay exercise's from `getSessionReplay` (types included). Add SS catalogue entries and tests, including a version with different settings. Verify: `npm test -- tracking-history catalogue` passes. *(SH-24 for history, SQ-11 for the replay, which is tested with the other reads in `workout-reads.test.ts`; the repository's session read now joins the plan row's settings.)*
- [x] 1.2 In `src/utils/graph-points.ts`, add the settings match, replace `own` with `matches`, keep each point's settings and plan version, and update `seriesPaths` and `entryMessage` wording. Add or update catalogue entries and tests: one differing setting of each of the four, a mixed point. Verify: `npm test -- helpers catalogue` passes. *(U-16 updated, U-45 new; `sameSettings` and `matchHistory` live in `graph-points.ts`.)*

## 2. Graphs view

- [x] 2.1 Let `Segmented` and `ChoiceChips` take string options, replace the switch with "Exercise match" (Strict default), delete `toggle.tsx`, its theme sizes and its tests and catalogue entries. Verify: `npm test -- primitives choice-chips theme-literals catalogue` passes.
- [x] 2.2 Filter by mode in `useExerciseGraphs`/`GraphsView`, find the opened session by version and start time, and update `ProgressGraph`'s lines and dots. Rewrite C-G03, C-GV02, C-GV07 and cover each scenario of "Exercise match modes". Verify: `npm test -- graphs-view progress-graph session-detail` passes. *(The hook reads each window's history once and re-aggregates on a match change; C-GV08 covers the mode scenarios.)*
- [x] 2.3 Add the settings line to each card, sharing its wording with `exercise-block.tsx`, with highlighted differences and a catalogue entry and test per scenario of "Graph settings line". Verify: `npm test -- graphs-view exercise-block-wording` passes. *(C-GV09; the wording is `src/utils/exercise-wording.ts`, C-M07.)*
- [x] 2.4 Update R-SESS-3, R-CMP-GRAPH-2 and the other mentions of the switch in `guidelines/SPEC-LLM-v2.md`. Verify: `grep -n "Include other" guidelines/SPEC-LLM-v2.md` finds nothing and the text matches the deltas.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify: all pass. *(All pass with the committed `theme.ts`; the uncommitted 5-colour `PlanPalette` in the working tree fails U-43. One old lint warning in `tracking-lifecycle.test.ts`. `npm run test:coverage` meets its thresholds.)*
- [x] 3.2 After archiving, retitle the scenarios of "Graphs view" and "Graph sliding window" that still say "switch" or "version" (the delta had to keep their titles). Verify: `openspec validate --specs --strict` passes and no graph scenario title names the switch. *(Seven titles retitled, and the cut scenario's "plan-version rule" now reads "exercise-settings rule".)*
- [ ] 3.3 *(Deferred, 2026-12-07: no emulator or phone attached; DV-18.)* On the emulator or phone (back up the phone's data first), open a session with history from two versions in both modes, tap a differing point, and check the line's wrapping in light and dark. Verify: recorded as a DV entry.
