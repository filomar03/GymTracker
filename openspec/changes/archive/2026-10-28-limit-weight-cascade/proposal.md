# Proposal

## Why

The weight cascade for sets without history (R-TRK-5) fires on every weight change of every set without history. That's useful once, to fill a new exercise from set 1. After that it overwrites weights the user already set on later sets: adjusting set 1 after set 2 was tuned resets set 2, and changing set 2 rewrites sets 3 and below.

## What Changes

- The cascade starts only from **set 1** of an exercise, and only when set 1 has no history. A weight change on any other set changes only that set.
- Set 1 cascades only on its **first** weight change (slider release or valid typed weight) while the tracking screen is open. Later changes of set 1 change only set 1. Leaving the screen and returning lets the next change of set 1 cascade again (screen-only state, R-LAYER-3).
- What a cascade does is unchanged: the value is recorded for every set without history below set 1, and those sets take set 1's slider range. Sets with history still neither start nor receive one.
- A typed weight outside the range still re-centres that set's own range (R-TRK-6); it only stops cascading outside the case above.
- Update R-TRK-5 and R-TRK-6 in `guidelines/SPEC-LLM.md` and the matching passages in `guidelines/SPEC.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: "Weight cascade for sets without history" is limited to the first weight change of set 1 while the screen is open. "Typed weight on a slider set" refers to the cascade only under that condition.

## Impact

- `src/hooks/use-tracking-session.ts` (`handleWeightChange`) and the `Loaded` type in `src/utils/tracking-timers.ts`. Both files come from `refactor-tracking-screen`, which must land first.
- `guidelines/SPEC-LLM.md` (R-TRK-5, R-TRK-6), `guidelines/SPEC.md` (the cascade passages).
- No service, schema or dependency changes.
