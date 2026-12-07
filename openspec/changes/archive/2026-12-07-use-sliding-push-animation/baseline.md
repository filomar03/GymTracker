# Frame-timing baseline

Shared by the four screen-transition changes (`use-sliding-push-animation`,
`defer-graphs-tab-build`, `load-screens-before-first-frame`,
`add-tracking-placeholder`).

## Procedure

With the phone attached (data backed up first, every call with `adb -s`), on a
release build:

1. `adb -s <phone> shell dumpsys gfxinfo com.anonymous.GymTracker reset`
2. The user opens and closes the screen once.
3. `adb -s <phone> shell dumpsys gfxinfo com.anonymous.GymTracker` and copy
   total frames, janky frames and the 50th/90th/95th/99th percentiles.

## Numbers

Not measured yet. On 2026-12-07 the four changes were implemented with no phone
or emulator attached, so the "before" numbers (the default push, which the code
no longer has) can only come from a build of commit `01d5693`. Pending with
DV-14.

| Screen | Build | Total frames | Janky | p50 | p90 | p95 | p99 |
|---|---|---|---|---|---|---|---|
| Session from calendar | before (`01d5693`) | | | | | | |
| Workout from home | before (`01d5693`) | | | | | | |
| Session from calendar | after all four | | | | | | |
| Workout from home | after all four | | | | | | |
