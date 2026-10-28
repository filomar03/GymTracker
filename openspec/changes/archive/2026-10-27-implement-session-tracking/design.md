# Design

## Context

See proposal.md. Relevant current state:

- Home starts the session (`startSession`) before pushing `/workouts/tracking/${planId}`; "Resume" pushes the same route. The route carries the plan id, not the session id.
- `getTrackingState(planId)` returns plan-ordered exercises (name, tips, feedback) and per set: `setIdx`, `targetReps`, `reps`, `weight` (recorded, else history seed, else null), `hasHistory`, `sliderMin/Max` (seed ± 50 %), `restSecs`, `isLast`. When the in-progress session is this plan's, recorded values are overlaid. Seeds come from completed sessions only, so bounds stay put.
- `sessionInProgress()` gives `{ id, planId, ... }`. `updateSet(sessionId, position, setIdx, { reps?, weight? })` writes one set (`weight 0` = not recorded; `position` is 1-based plan order). `setFeedback(sessionId, position, text | null)` stores blank as null. `completeSession(id)` sets `ended_at`. `startSession` writes target reps and `weight = 0` for every set and prefills feedback.
- Timer state has no column in the schema; it is screen-side by contract (`TrackingSet` doc comment).
- Installed: gesture-handler, reanimated, expo-symbols, theme primitives. Not installed: slider.
- Session ids are SQLite rowids (`INTEGER PRIMARY KEY` without `AUTOINCREMENT`): deleting the newest session (discard) frees its id for the next session.

## Goals / Non-Goals

**Goals:**
- A working tracking screen that keeps all domain rules in the service; the screen only decides *when* to call `updateSet` / `setFeedback` / `completeSession`.
- Small presentational components; screen holds state.

**Non-Goals:**
- No service/DB/schema changes; timer state is not persisted to the DB.
- No background notifications when the app is backgrounded during a rest; the alarm only rings while the app is in the foreground.
- No volume-down handling on iOS (no public API intercepts volume buttons without changing the volume); there the alarm stops via Stop or leaving the foreground.
- No discard action on this screen (home's in-progress popup already offers it).
- No unit setting; weights are plain numbers.

## Decisions

### 1. Resolve the session from the route's plan
- **Choice:** On focus, `sessionInProgress()`; if its `planId` equals the route's id, load `getTrackingState(planId)` and keep `sessionId`; otherwise render "No session in progress for this plan".
- **Why:** Home already owns starting sessions; the screen never starts one, so a deep link or stale back-stack entry can't create a session. Alternative: switch the route to a session id — rejected, it changes the screen map.

### 2. Screen state: service snapshot + local overlays
- **Choice:** Load `TrackingState` once per focus into state, then update it locally on every edit (optimistic) while writing through the service. Local-only state per set: `seed` (the slider centre: the history seed, or the entered weight for no-history sets — initialised from a recorded weight on resume) and per timer: `idle | running(endsAt) | ringing | done | skipped` (`ringing`, `done` and `skipped` all count as finished for recording and for the completion prompt).
- **Why:** Avoids refetching after every tap; the service stays the source of truth for persisted data. Writes that throw show `Alert.alert` and refetch.

### 3. Recording rules (from the confirmed requirements)
- Reps −/+ (min 0) and slider changes write immediately: reps on press, weight on `onSlidingComplete` (slider step 0.5, value shown live).
- No-history text field: on submit/blur, a number > 0 is written and becomes that set's `seed`, so the set re-renders as a slider at seed ± 50 %. Invalid input is ignored.
- Typed weight on a slider set: tapping the weight label swaps it for a numeric `TextInput` (prefilled with the current weight, autofocused). On submit/blur a number > 0 is written immediately; if it is outside the current `[min, max]` it also becomes the set's `seed` (slider re-centres at seed ± 50 %), otherwise the range is kept. Invalid input is ignored. Either way the field reverts to the label.
- Timer for set *n* reaches zero (→ `ringing`, or straight to `done` when it expired while away) or is skipped → `updateSet` with set *n*'s displayed reps and weight (if it has one). That's how an untouched seeded weight gets recorded.
- Every set has a timer, the last of each exercise included (it reuses the exercise's `restSecs`; `TrackingSet.isLast` is no longer used to hide it). Complete → `completeSession`, then `router.back()`; it records no set values, since sets are completed only by their timers.
- Feedback: local text; written on `onEndEditing`/blur; the clear button sets it to "" and calls `setFeedback(..., null)` immediately.

### 4. Rest timers: end-timestamp, screen-owned, module-cached
- **Choice:** A timer is `{ status, endsAt }`. Start sets `endsAt = now + restSecs*1000`; a single 250 ms interval in the screen (only while some timer runs) recomputes remaining time and moves timers whose `endsAt` passed to `ringing`. Timer state is stored in a module-level `Map<string, TimerState[][]>` keyed by session id **and** `startedAt`, because a discarded session's id is reused by the next session and an id-only key handed it the discarded timers (it looked resumed); entries of other sessions are dropped on load. This keeps the state so leaving and re-entering the screen (e.g. home → resume) keeps it; a timer that expired while away goes straight to `done` on return, without ringing. A `ringing` timer found in the cache on return is also set to `done` (leaving the screen ends the alarm).
- **Gate (strict screen order):** flatten the timers in screen order (exercise order, then set order). Start and Skip of timer *k* are enabled only when it is `idle`, no timer is `running` or `ringing`, and every timer before *k* in that order is `done` or `skipped`. Skip sets it to `skipped` and records its set.
- **Alarm:** while a timer is `ringing`, React Native's `Vibration.vibrate(ALARM_PATTERN, true)` loops a strong vibration (Android: 800 ms buzz, 400 ms pause; iOS: its fixed vibration with the same pauses) until `Vibration.cancel()`, with no automatic cut-off. No sound: on a locked screen neither sound nor haptics fired, so the alarm is foreground-only and a plain motor vibration is strong enough there; `expo-haptics` taps were too weak, and `expo-audio` was dropped. `VIBRATE` is declared in `app.json` (it used to come from `expo-haptics`' manifest). Ringing ends (→ `done`) on: the timer's Stop button; a volume-down press (decision 7); an `AppState` change away from `active` (the power button turns the screen off, which backgrounds the app); or the screen losing focus / unmounting. At most one timer can ring, since the gate allows only one running timer.
- **Why:** Timestamps are immune to interval drift and JS pauses; one interval is cheaper than one per timer. The module cache is the simplest persistence without a schema change. Alternative: persist to SQLite — rejected (schema change, out of scope).
- **Bar:** a left-anchored `Animated.View` (Reanimated) whose width is `elapsed / total`, so it fills left to right: empty when idle, growing while running, full while ringing, full and green (`#30a46c`, also the label and the Done/Skipped badge) when done or skipped. On each status change the component starts one linear `withTiming` to full over the remaining rest, so the bar moves smoothly on the UI thread between the screen's 250 ms ticks (which still drive the m:ss label); per-tick re-renders do not restart the animation.

### 5. Components
- `src/components/rest-timer.tsx`: props `{ totalSecs, status: "idle" | "running" | "ringing" | "done" | "skipped", remainingMs, canStart, canSkip, onStart, onSkip, onStop }`; bar (fills left to right) + label + controls: Start and Skip while idle (each disabled unless allowed), a disabled "Resting" while running, a prominent **Stop** while ringing, and a disabled "Done" / "Skipped" afterwards.
- `src/components/tracking-set-row.tsx`: props for one set (reps, weight, seed, min/max, callbacks); renders reps −/+ and either `Slider` (with a tappable weight label that switches to an inline numeric `TextInput`) or the numeric `TextInput`. The row only reports a parsed weight; the screen decides whether it re-seeds.
- `src/components/tracking-exercise.tsx`: the exercise card (name, tips, set rows with a rest timer after every set, feedback field with clear button).
- Styling follows `PlanCard`/`ExerciseBlock`: `ThemedView type="backgroundElement"`, rounded 12, `Spacing`, `#3c87f7` filled "Complete workout" button.
- **Tips** are shown once under the exercise name rather than repeated on every set row; the content is identical per set.

### 6. Header and navigation
- `options={{ title: "Workout" }}` on the tracking `Stack.Screen`; the screen also sets the plan title in the body. Back leaves the session in progress (home's popup handles resume/complete/discard).

### 7. Volume-down stops the alarm (Android local module)
- **Choice:** a local Expo module `modules/volume-key` (Kotlin, Android only, autolinked from `modules/`) exposing `setArmed(armed: boolean)` and an `onVolumeDown` event, plus a `Package` that registers a `ReactActivityHandler` (`expo-modules-core`). Expo's `ReactActivityDelegateWrapper` forwards the activity's `onKeyDown`/`onKeyUp` to every registered handler and consumes the key when one returns `true`, so the window never adjusts the volume. While armed, the handler consumes `KEYCODE_VOLUME_DOWN` (no volume change, no volume UI) and reports the first key-down of each press as the event; unarmed it returns `false` and the key behaves normally. The module disarms itself on destroy (JS reload). JS uses `captureVolumeDown(cb)` from `modules/volume-key/index.ts`, which arms, subscribes, and returns a disarm-and-unsubscribe function; the native module is loaded with `requireOptionalNativeModule`, so on iOS it is a no-op. The screen captures volume-down while a timer rings.
- **Why:** no Expo module or common library intercepts hardware key presses without the volume changing, and volume-change listeners miss the press when the volume is already at minimum. The activity-handler hook keeps all native code inside the module and leaves `android/` fully generated (Continuous Native Generation). Alternatives: a config plugin patching `dispatchKeyEvent` into the generated `MainActivity` with `withMainActivity` — rejected once the handler hook was found, since it edits generated source by string merge and needs re-checking on every template change; `react-native-volume-manager` — rejected, it reacts to volume changes, so the volume still moves and nothing fires at minimum volume.

## Risks / Trade-offs

- [Timer state lost on app restart] → Accepted: after a restart timers show as idle, so completing asks for confirmation; recorded data is intact.
- [Alarm has no automatic cut-off] → By request it repeats until stopped; leaving the foreground or the screen also ends it, so it cannot ring unattended in the background.
- [Custom native code] → The volume-key module and its `MainActivity` patch need a rebuilt dev build and must be re-checked on each SDK upgrade; the patch only consumes volume-down while armed.
- [Timer can't alert while the app is backgrounded] → On return it is finished silently; notifications are a later change.
- [Native modules] → The slider and the volume-key module need a rebuilt dev build; noted in tasks.
- [Alarm with the screen locked] → Not supported: the app leaving the foreground ends ringing; notifications are a later change.
- [Completing with unfinished timers] → After the confirmation, sets whose timer neither finished nor was skipped keep only the user's edits (untouched seeded weights stay 0). Accepted: the prompt warns, and skipping a timer is one tap. The home popup's "Complete" behaves the same way.
- [Optimistic local state diverging] → On any service error, alert and refetch.

## Migration Plan

1. `npx expo install @react-native-community/slider`; declare `android.permission.VIBRATE` in `app.json`.
2. Build components, then the screen, then the header title.
3. Revise the timers to the strict order, Skip, and the ringing alarm; add the `modules/volume-key` local module and its config plugin.
4. Verify with `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`, and a manual pass on a rebuilt dev build. Rollback: revert files and the three dependencies; no data changes.

## Open Questions

- Whether a weight entered for a no-history set should also prefill the remaining no-history sets of the same exercise. Not required by the spec; can be added later without changing it.
