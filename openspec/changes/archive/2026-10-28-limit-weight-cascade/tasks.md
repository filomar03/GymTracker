# Tasks

## 1. Limit the cascade

- [x] 1.1 Add `cascaded: boolean[]` (per exercise; doc comment: whether set 1 already cascaded during this screen visit) to `Loaded` in `src/utils/tracking-timers.ts`, and initialise it to all `false` in `load()` in `src/hooks/use-tracking-session.ts`. Verify: `npx tsc --noEmit` passes.
- [x] 1.2 In `handleWeightChange`, cascade only when `i === 0 && !sets[0].hasHistory && !data.cascaded[e]`, set `cascaded[e]` to `true` in the same `setLoaded`, and otherwise touch only set `i` (its own re-centring unchanged). Update the inline comment and the hook's doc comment to match. Verify: `npx tsc --noEmit` and `npx expo lint` pass.
- [x] 1.3 Manual check on an exercise without history: the first slider release on set 1 fills the sets below; a second change of set 1 changes only set 1; a change on set 2 changes only set 2; typing 140 first on set 1 fills the sets below with range 70-210; leaving and returning lets set 1 cascade again; a set with history never cascades. Verify: each matches the session-tracking delta scenarios.

## 2. Update the product spec

- [x] 2.1 Rewrite R-TRK-5 and the cascade clause of R-TRK-6 in `guidelines/SPEC-LLM.md` to the new rule (first weight change of set 1 without history per screen visit; any other change touches only that set). Verify: `grep -n -i cascade guidelines/SPEC-LLM.md` shows only the new wording.
- [x] 2.2 Update the matching cascade passages in `guidelines/SPEC.md` (found with `grep -n -i cascade guidelines/SPEC.md`, around lines 351 and 465), keeping its human-oriented tone. Verify: no passage there still says that any set without history cascades.
