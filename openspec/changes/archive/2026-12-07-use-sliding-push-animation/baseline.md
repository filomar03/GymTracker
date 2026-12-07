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

## Emulator numbers, per commit (2026-12-07)

These were taken on the emulator, not the phone, so they don't replace the
table above.

**Setup:**
- Device: `gymtest` AVD (x86_64, API 36, `-gpu host`, headless).
- Builds: six release builds (R8, x86_64), one per commit. They differ only
  in JS.
  - `01d5693`: base.
  - `517270a`: sliding push.
  - `ba912ed`: Graphs built late.
  - `0650e89`: load before the first frame.
  - `be78ebd`: tracking placeholders.
  - `3312176`: exercise match (not a transition change).
- Data: each run reset the app to the same `make-test-db.py --today
  2026-12-07` database and warmed up first.
- Order: three rounds, with the builds in a shuffled order each round.

**What was measured:**
- **Cycles:** 30 per build and scenario, driven on the device by one root
  script.
  - T: tracking from home, push and Back.
  - S: session from calendar, push, then the Graphs tab, then Back.
  - P: plan view from the session's plan link, push and Back.
- **Frames:** `gfxinfo framestats` gives each frame's UI-thread and
  RenderThread time.
- **CPU:** `/proc/<pid>/task/*/schedstat` gives the CPU time of each app
  thread in each step.
- **Recordings:** 8 per build and scenario. Android's screen recorder writes
  a frame only when the screen changes, so its timestamps show exactly when
  the screen moved and where a frame was skipped.
- **Statistics:** values are means. "Significant" means p < 0.01 against the
  previous build (Mann-Whitney).

**Push results (Back follows the same pattern):**

| | base | slide | graphs late | load early | placeholders | match |
|---|---|---|---|---|---|---|
| T motion on screen (ms) | 500 | 250 | 250 | 250 | **368** | 366 |
| T skipped frames per open | 0 | 0 | 0 | 0 | **0.3** (5 of 8 recordings) | 0.3 |
| T worst UI-thread frame (ms) | 11.2 | 11.8 | 11.3 | **3.4** | **14.5** | 14.7 |
| T JS CPU (ms) | 39.0 | 37.4 | 37.2 | **34.7** | **41.1** | 40.9 |
| T app CPU (ms) | 140 | **117** | 117 | 114 | **124** | 124 |
| S motion on screen (ms) | 500 | 266 | 300 | 300 | 300 | 300 |
| S worst RenderThread frame (ms) | 32.7 | 31.7 | **16.6** | 16.6 | 16.6 | 16.7 |
| S worst UI-thread frame (ms) | 24.1 | 24.6 | 21.7 | 21.7 | 21.7 | 21.4 |
| S JS / RenderThread CPU (ms) | 35.9 / 38.9 | 34.2 / **25.7** | **38.2 / 35.5** | 37.0 / 35.5 | 38.2 / 35.8 | **39.6** / 36.3 |
| P app CPU (ms) | 85 | **67** | 68 | 67 | 67 | 64 |

**Verdict per change:**

- **Sliding push (`517270a`): an improvement.**
  - Push and Back move for half as long (500 → 250 ms).
  - CPU per screen change drops 15–25%, and RenderThread CPU drops about 35%.
  - No frame was skipped before or after.
  - Why: the old default animation cross-fades two full screens for 500 ms,
    so every frame blends two layers. The slide is shorter and only moves
    them.
- **Graphs built late (`ba912ed`): helps where it aims, at a small cost.**
  - Gain: it removes the 33 ms RenderThread frame at the start of a session
    push, because the graph SVGs are no longer drawn in the slide's first
    frame.
  - What remains: the push's longest frame is still 33 ms. The UI thread
    still spends about 22 ms in that frame mounting the Replay list, which
    no change touched. This is now the main cost of opening a session.
  - Cost: +4 ms JS and +10 ms RenderThread CPU per open, 35 ms more
    motion, and one extra frame just after the slide with almost no visible
    change.
  - Probably worth keeping on a phone, where a 33 ms RenderThread frame does
    skip.
- **Load before the first frame (`0650e89`): a small efficiency gain.**
  - Opening tracking commits once instead of twice: its worst UI-thread frame
    drops from 11.2 to 3.4 ms and JS from 37 to 35 ms.
  - Session and plan view are unchanged.
  - On the emulator the screens already slid in filled before this change
    (the database reads are synchronous), so it shows no visible difference
    here.
- **Tracking placeholders (`be78ebd`): a regression on every measure.**
  - The screen moves for 250 → 368 ms.
  - A frame is skipped in 1 of 3 opens (0 before), and the worst UI-thread
    frame goes from 3.4 to 14.5 ms.
  - JS CPU rises by 6.4 ms (+18%).
  - All of the extra cost falls 250 ms after the tap: the end of the slide,
    when the cards replace the grey blocks. After that, every weight
    slider's thumb visibly travels from the left edge to its value.
  - Why: the change moves the cards' mount from the tap frame, where
    `0650e89` had made it cheap, to one heavy frame right after the slide.
  - Recommendation: revert (DV-17).
- **Exercise match (`3312176`):** +1.4 ms JS on a session push; nothing else.

The late burst of motion about 1.6 s after each push is the list's scroll
indicator fading out. It appears in every build.
