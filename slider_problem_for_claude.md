# Slider crash in the tracking screen

## Summary

After applying the change `zero-weight-slider-and-avg-max-graph`, opening a
workout in the tracking screen (`src/app/workouts/tracking/[programId].tsx`)
showed a black body under the header and closed the app about a minute later
(about 66 s of uptime in the logged crashes). The Android crash log shows a
native stack overflow on the JavaScript thread. Replacing the set-row slider
with a placeholder view made the screen work.

The slider is the trigger. The exact loop has not been proven yet. The
suspects are listed below, with the evidence for each.

## Symptoms

- The tracking screen opens: back arrow and title are visible.
- The body is black. No plan title, no exercise cards.
- No JavaScript error in the console and no red box.
- Tapping the back arrow still shows the native press effect, so the native
  side is alive.
- The app then closes on its own, about 66 s after launch.
- The problem started with the change `zero-weight-slider-and-avg-max-graph`.
  Before it, a first-time set showed a numeric text field, not a slider.

## How we found it

1. **Service layer ruled out.** A Node harness ran the real `tracking.ts` and
   `workout.ts` against an in-memory SQLite database with the app schema.
   Flows tested: create plan, start session, record weights (0 and typed
   out-of-range values), complete, second session seeded from history, plan
   edited into a new version, discard, restart. All returned correct
   tracking state.
2. **Read paths ruled out.** Day list, calendar session days, replay, plan
   cards, and plan detail all returned data.
3. **Bundling ruled out.** `npx expo export --platform android` built with no
   resolution errors. `npx tsc --noEmit` and `npx expo lint` passed.
4. **Debugger stepping.** Stepping showed the render reaches
   `if (loaded === undefined) return null;`, then the content `return`, then
   the `loaded.state.exercises.map` and `ex.sets.map` in the screen
   (lines 507 and 509). The app kept running for a while and then closed.
5. **Native crash log (`log.txt`).** Three crashes, at 03:21, 03:30 and 03:31
   on the same day. Each one is `SIGSEGV`, fault address `0x0`, on thread
   `mqt_v_js` (the JS thread). The backtrace is Hermes frames alternating
   with `jsi::Function::call`. That is JavaScript calling native, which calls
   back into JavaScript, repeated until the native stack runs out. The build
   is a release build without JS symbols, so the Hermes frames cannot be
   mapped to source lines.
6. **Bisect.** The slider in `tracking-set-row.tsx` was replaced with a plain
   `<View>` (the original is kept behind `{false && ...}`). With the placeholder
   the screen rendered and worked. The slider is the trigger.

## What the slider change added

The change introduced these slider behaviours, none of which existed before:

- Every set shows a slider, including first-time exercises. Before, those
  sets showed a text field.
- A first-time set starts at weight 0, with a range of 0 to 100.
- The slider's `value` is the stored weight, which is 0 for new sets.
- `onValueChange` drives a live label (`setSliding`), so the row re-renders
  on every value event, not only on release.

## The slider wrapper (`@react-native-community/slider` 5.2.1)

The app uses the compiled wrapper in `dist/Slider.js`. Relevant points:

- `onValueChangeEvent` calls the app's `onValueChange` and also calls
  `setCurrentValue` in the wrapper's own state. Each native value event
  re-renders the wrapper.
- The wrapper creates new handler functions (`onChange`,
  `onRNCSliderValueChange`, `onRNCSliderSlidingComplete`) on every render.
- `passedValue = Number.isNaN(value) || !value ? undefined : value`.
  **A weight of 0 is passed to the native component as `undefined`.** Every
  new first-time set starts at 0, so this path runs for every new set.
- On Android, programmatic `value` updates go through `setValue` ->
  `updateValue` -> `setProgress` (`ReactSlider.java`). `setValue` is ignored
  while the thumb is being dragged (`isSliding()`).

## Suspected loop (not yet confirmed)

A synchronous cycle would look like this:

1. The row renders, and the native slider receives a `value` prop.
2. Native applies the value and emits a value-change event.
3. The wrapper's `onValueChangeEvent` calls `setSliding` and `setCurrentValue`.
4. The rows re-render, with new handler identities and the `undefined` value
   path.
5. Native receives the updated props and emits again.

Each pass nests native and JavaScript frames, so the stack grows until it
overflows. That matches the log. The exact prop that changes on each pass
has not been identified.

The other candidate is `RestTimer` (`rest-timer.tsx`, untracked). It drives
Reanimated from effects on mount, and it mounts for every set. It has not
been tested in isolation.

## Current state of the code

- `src/components/tracking-set-row.tsx` has the placeholder. The original
  `<Slider>` is kept behind `{false && ...}`, with a comment marking it as a
  debug change. The original file is also in the scratchpad at
  `/tmp/claude-1000/-home-filo-Ai-projects-GymTracker/0a979c45-1483-419e-9244-4e05943e4c25/scratchpad/tracking-set-row.orig.tsx`.
- `tsc --noEmit` passes with the placeholder.

## Next steps

Test one change at a time, with a full rebuild or reload for each test:

1. Restore the real `<Slider>`, and remove `onValueChange={setSliding}`,
   keeping only `onSlidingComplete`. If the crash stops, the live-value
   callback closes the loop. The label would then update only on release.
2. If it still crashes, keep the slider and handle the 0 value explicitly
   (pass `value={weight}` through a helper that does not treat 0 as missing).
   Also make the `onSlidingComplete` and `onValueChange` handlers stable with
   `useCallback`.
3. If neither test changes the result, disable `RestTimer` in
   `tracking-exercise.tsx` and test again.

## Related logs (not this bug)

- `10-22`: a Scudo heap abort in `.anydeskandroid`, unrelated.
- `10-27`: `Unable to load script`, because Metro was not running.
