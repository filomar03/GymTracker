# Proposal

## Why

The plan creation screen (`workouts/create`) is still a placeholder: the home
screen's "+" action and its empty state both navigate into it, so the app has
no way to create a workout plan yet. The service layer is already complete
(`createPlan` in `WorkoutService`), so the screen and its components are the
last piece needed to make the create path functional.

## What Changes

- Replace the placeholder `src/app/workouts/create.tsx` with a working create
  screen: a plan title field, an editable exercise list (name, tips, sets,
  reps, rest), add-exercise and remove-exercise controls, and a Save action
  that persists a new chain root via the existing `createPlan` service method
  and returns to the home screen.
- Add drag-to-reorder to the exercise list, using the already-installed
  `react-native-gesture-handler` and `react-native-reanimated` (no new
  dependencies), with the list order persisted as saved.
- Add a presentational, props-driven exercise row component in
  `src/components/` (kebab-case, Material-styled via the existing
  `ThemedView`/`ThemedText`/`Colors`/`Spacing` primitives) that the screen
  composes; it is built reusable by the later plan edit screen.
- Surface service validation errors (blank title, missing exercise name,
  non-integer or out-of-range sets/reps/rest) with an alert, matching the
  home screen's error pattern; the screen requires at least one exercise
  before saving.
- No changes to the service layer, DB layer, or schema: the screen calls
  `createPlan` with a `PlanInput` and holds no domain logic.

## Capabilities

### New Capabilities

- None. The create screen's behavior belongs to the screen-and-navigation
  capability already established by the in-flight `specify-gymtracker`
  change; this change implements that requirement rather than introducing a
  new capability.

### Modified Capabilities

- `progress-and-navigation`: the "Plan creation" requirement (defined in the
  in-flight `specify-gymtracker` delta spec) is implemented as the working
  create screen — titled input, add/remove exercises, drag-to-reorder, and
  save as an active chain root appearing on the home screen.
- `app-foundation`: the "App boots and navigates" requirement is modified so
  the `workouts/create` route is no longer a stub but a working screen
  (following the same pattern `implement-home-screen` used for the home
  screen).

## Impact

- Affected code: `src/app/workouts/create.tsx` (placeholder replaced), one new
  component file in `src/components/`. No service, DB, or layout changes; the
  root stack already declares the `workouts/create` route with a header.
- Affected specs: `specs/progress-and-navigation/spec.md` (ADDED requirements
  for the working create screen) and `specs/app-foundation/spec.md`
  (MODIFIED "App boots and navigates") in this change's delta.
- Dependencies: none added — `react-native-gesture-handler`,
  `react-native-reanimated`, `expo-router`, and `expo-sqlite` are already
  installed.
