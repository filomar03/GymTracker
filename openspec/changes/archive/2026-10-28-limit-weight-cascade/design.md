# Design

## Context

After `refactor-tracking-screen`, `handleWeightChange` in `src/hooks/use-tracking-session.ts` handles weight changes. On a set without history (`!sets[i].hasHistory`) it marks that set and every set without history below it as `touched`. Touched sets get the weight and the slider centre, and are written through `updateSet`. Screen-only state such as `seeds` and `feedback` lives in `Loaded`, which `load()` rebuilds on every focus and after any failed write. See proposal.md for the motivation and the session-tracking delta for the rules.

## Goals / Non-Goals

**Goals:**
- Limit the cascade to the first weight change of set 1 per screen visit, with as little code change as possible.

**Non-Goals:**
- Persisting the flag across visits, in the DB, or in a module cache like `timerCache`.
- Changing slider ranges, typed-weight validation, or the service layer.

## Decisions

- **The flag is a per-exercise `cascaded: boolean[]` in `Loaded`.** It sits next to `seeds` and `feedback`, the other screen-only per-exercise state. `load()` initialises it to all `false`, so a new focus resets it, which is what "leaving and returning cascades again" requires. A ref cleared in the focus effect would also work, but it would be a second source of screen state outside `Loaded`.
- **"Set 1" means the first displayed set (`i === 0`).** The sets come ordered by `setIdx`, so index 0 is set 1. Comparing the index avoids depending on how `setIdx` is numbered.
- **The cascade condition becomes `i === 0 && !sets[0].hasHistory && !data.cascaded[e]`.** When it holds, the existing `touched` logic runs unchanged and `cascaded[e]` becomes `true` in the same `setLoaded` call. Otherwise `touched` is only `j === i`. The set's own re-centring on an out-of-range weight (R-TRK-6) stays as it is.
- **Any first change of set 1 uses up the cascade**, including a slider released at the value it already had. That matches "first drag/input" literally and keeps the rule simple.

## Risks / Trade-offs

- [A failed write refetches through `load()`, which also resets `cascaded`] → After a write failure the next change of set 1 can cascade again. It is rare, already alerted, and equivalent to re-entering the screen. Accepted.
- [Returning to the screen and changing set 1 again overwrites sets below that the user tuned in an earlier visit] → This is the behaviour the user chose ("while screen is open"). The spec scenario "Returning to the screen allows a new cascade" records it.
