# Proposal

## Why

Tracking a workout is the app's core loop, but `workouts/tracking/[programId]` is still a placeholder. Home already starts a session and pushes the route (card tap, and "Resume" in the in-progress popup), so a session gets created and then can't be recorded. The tracking service is complete (`getTrackingState`, `updateSet`, `setFeedback`, `completeSession`, `sessionInProgress`), so only the screen and its UI pieces are missing.

## What Changes

- Replace the placeholder tracking screen with a working one for the in-progress session of the routed plan. Each exercise is a non-editable block (name, tips) with one row per set and a feedback field; a "Complete workout" button sits at the bottom.
- **Reps:** a label starting at the plan's target with −/+ buttons.
- **Weight:** a slider seeded from the chain's history for that exercise and set index (range seed ± 50 %). With no history, a numeric text field; once a weight is entered it becomes that set's seed and the set shows a slider around it. On a slider set, tapping the weight label turns it into a numeric field for typing an exact weight; an entry outside the slider's range re-centres the slider on it.
- **Rest timers:** one after every set, the last set of each exercise included (it uses the exercise's rest time; skip it when no rest is needed). They run strictly in screen order: a timer can be started or skipped only when no timer is running or ringing and every timer above it on the screen (earlier exercises included) has finished or been skipped. The bar fills left to right while running. At zero the timer rings: a Stop button replaces its start control and the phone vibrates in a repeating pattern (no sound) until Stop, volume-down (Android, without changing the volume), or the app leaving the foreground (e.g. the power button). Finished or skipped timers can't be restarted.
- **Set completion:** a set is completed when its rest timer reaches zero or is skipped; this applies to every set, the last included. Completing a set records its displayed reps and weight, including an untouched seeded weight. Every set stays editable; edits are saved immediately.
- **Feedback:** prefilled from the chain's last session, editable, with a clear button; saved as-is.
- **Completion:** if any timer has neither finished nor been skipped or any set has no weight, ask for confirmation first; then end the session and return home. Completing records nothing further: sets whose timer never finished keep only the user's edits.
- Add `@react-native-community/slider` with `npx expo install`. The alarm uses React Native's built-in `Vibration` (strong motor vibration rather than a haptic tap), with `android.permission.VIBRATE` declared in `app.json`. No sound: neither sound nor vibration fires with the screen locked, so the alarm is foreground-only by design.
- Add a local Expo module `modules/volume-key` (Android) with a config plugin, so volume-down can stop a ringing alarm without changing the volume.
- No service, DB, or schema changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `session-tracking`: the tracking requirements defined in the in-flight `specify-gymtracker` delta (reps, weight seeding, sequential timers, feedback, completion) are implemented on a working screen, with screen-level rules for when a set counts as completed, how an entered weight becomes a seed, and how the screen opens the in-progress session.
- `app-foundation`: "App boots and navigates" is modified so the tracking route is a working screen.

## Impact

- Affected code: `src/app/workouts/tracking/[programId].tsx` (placeholder replaced), new components in `src/components/` (set row, rest timer, tracking exercise block), `src/app/_layout.tsx` (header title), `package.json` (slider dependency), `app.json` (`VIBRATE` permission), `modules/volume-key/` (local Expo module, autolinked).
- Native modules: the slider package and the local volume-key module are native; an existing development build must be rebuilt. Volume-down handling is Android-only.
- Overlap: `implement-workout-creation`, `-edit`, and `-view` are in progress with uncommitted edits, including to `_layout.tsx` and the same "App boots and navigates" requirement; this change must not revert them.
