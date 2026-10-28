# Design

## Context

See proposal.md for motivation. The relevant current state:

- `src/db/` (typed SQLite layer) and `src/services/` (`workout.ts`, `tracking.ts`, `chain.ts`, `types.ts`) are fully implemented — `implement-service-layer` is 20/20 complete. The service methods this change consumes already exist and throw descriptive `Error`s on contract violations (`implement-service-layer` design decision 9): `getActivePlans()` (MRU-ordered `PlanCard[]` with optional `estimatedDurationSeconds`), `startSession(planId)`, `sessionInProgress()`, `completeSession(sessionId)`, `deleteSession(sessionId)`, `deletePlan(planId)`.
- All service calls are synchronous (expo-sqlite sync API).
- The route map per `guidelines/screen_map` exists with placeholder screens: `/workouts/create`, `/workouts/view/[programId]`, `/workouts/edit/[programId]`, `/workouts/tracking/[programId]` all resolve to `PlaceholderScreen` today.
- The home screen (`src/app/(tabs)/workouts/index.tsx`) currently renders a `PlaceholderScreen`.
- Themed UI primitives exist: `ThemedText`/`ThemedView` (`src/components/`), `Colors`/`Spacing` (`src/constants/theme.ts`), `useTheme()`. Components live outside `src/app/` with kebab-case filenames (AGENTS.md and existing convention).

The normative behavior is `guidelines/SPEC-LLM.md` §8.1 (R-HOME-*), documented in `guidelines/SPEC.md` §6.1; this change's spec delta restates the home-screen part under `app-foundation`.

## Goals / Non-Goals

**Goals:**

- A working home screen: MRU-ordered plan cards (title + estimated duration), an app-bar title "Workout plans" with the create action as a "+" symbol in the app bar, card tap → start tracking, long-press → View/Edit/Delete menu, the resume/complete/discard popup (on startup and on card tap while a session is in progress), a vertically centered empty state, and a focus-based list refresh.
- Thin screen: all reads and writes go through the existing service methods; the screen holds no domain logic.

**Non-Goals:**

- No changes to the other screens (view/edit/tracking/progress stay placeholders until their own changes).
- No DB or schema changes; no new dependencies. The only service change is the additive `PlanCard.lastTrackedAt` field (decision 10).
- No rest timers, sounds, weight sliders, or graphs — those are tracking/progress-screen territory.

## Decisions

### 1. One screen file plus one presentational card component
- **Choice:** `src/app/(tabs)/workouts/index.tsx` is the screen (state, wiring). `src/components/plan-card.tsx` is the only new component: it renders title + estimated duration and takes `onTap`/`onLongPress` callbacks.
- **Why:** The card is the only reusable visual unit; everything else (popup, menu) is a native `Alert.alert`, so no further components are needed. Alternative considered: screen-local card component — rejected, components belong in `src/components/`.

### 2. Native `Alert.alert` for popup and context menu
- **Choice:** The in-progress choice (Resume / Complete / Discard) and the card context menu (View / Edit / Delete) are `Alert.alert` dialogs; Delete is a second confirmation `Alert.alert` before calling `deletePlan`.
- **Why:** Native, zero new dependencies, consistent cross-platform (iOS action sheet, Android dialog). Alternative: a custom modal for a richer context menu — deferred to a later change; the service contract is unchanged either way.

### 3. State from `getActivePlans()`, refetched on focus
- **Choice:** The screen holds `PlanCard[]` in state, initialized from `getActivePlans()`, and refetches via `useFocusEffect` (expo-router) every time the screen gains focus.
- **Why:** Synchronous service calls make this a plain state refresh; focus covers returning from create (new card), edit (MRU shift, cloned tail), tracking (session completed → MRU shift + duration estimate appears), and delete (card disappears). No shared store is needed for a single-screen list.
- **Error handling:** any service `Error` is surfaced with `Alert.alert(error.message)`; no silent failure.

### 4. Card tap: in-progress guard, then start
- **Choice:** On tap: `sessionInProgress()` →
  - `null`: `startSession(planId)` (the service enforces the single-session rule and that the plan is active) → `router.push(`/workouts/tracking/${planId}`)`.
  - non-null: show the Resume / Complete / Discard popup; **no `startSession` call** while a session is in progress —
    - **Resume** → `router.push(`/workouts/tracking/${inProgress.planId}`)` (the tracking screen will resume from `getTrackingState`, which overlays the in-progress session for its plan);
    - **Complete** → `completeSession(inProgress.id)`, then refetch the list;
    - **Discard** → confirm, then `deleteSession(inProgress.id)`, then refetch the list.
- **Why:** Matches the "Single in-progress session" spec; keeping the guard in the service means the screen cannot accidentally create a second session, and the popup is the intended UX path rather than an error dialog.

### 5. Startup popup on the home screen
- **Choice:** On first mount (the app lands on the home screen via the root redirect), run the same `sessionInProgress()` check and show the popup if a session is in progress.
- **Why:** This is the "on app startup" half of the single-in-progress rule; the home screen is the landing route, so it is the natural place. The check runs on mount only (not on every focus) to avoid popup fatigue on ordinary navigation.

### 6. Long-press via `Pressable` (`onLongPress`)
- **Choice:** The card uses React Native's `Pressable` with `onLongPress` + `delayLongPress`; long-press opens the View / Edit / Delete `Alert.alert`.
- **Why:** In the installed RN 0.88, `react-native` does not export `LongPressable` — long-press is a first-class `Pressable` prop (`onLongPress`, `delayLongPress`), so no separate component is needed. Delete requires a confirmation step because the service-decided removal can be a hard delete (irreversible for session-less chains).

### 7. Estimated duration formatting
- **Choice:** `estimatedDurationSeconds` renders as whole minutes (e.g. "≈ 12 min"); when the field is absent (plan with no completed sessions) the line reads "No duration estimate".
- **Why:** Minute granularity is the natural reading of an average duration on a small card. This is a minor UI choice recorded here, not in the spec.

### 8. Empty state
- **Choice:** When the list is empty: a block vertically centered in the screen with the hint "No plans yet." and a create button ("Create your first plan") that navigates to `/workouts/create`.
- **Why:** First-run users must be able to create their first plan from the home screen; the create action is already required by the spec. Vertical centering makes the empty state the visual focus of an otherwise blank screen, and the wording repeats nothing already said by the "Workout plans" app-bar title.

### 9. App-bar title and "+" create action
- **Choice:** The `Tabs.Screen name="workouts"` options in `src/app/(tabs)/_layout.tsx` set `title: "Workout plans"` and a `headerRight` "+" button (a `Pressable` rendering "+", in `src/components/create-button.tsx`) that navigates to `/workouts/create`. The root `Stack.Screen name="(tabs)"` in `src/app/_layout.tsx` sets `headerShown: false`, so the tab's header (title + "+" action) is the only app bar shown over the home screen; otherwise the root stack renders its own header for the `(tabs)` group, whose default title is the literal text "(tabs)". The in-screen header row (subtitle + create button) is removed from `index.tsx`; the screen body is only the card list or the empty state, and its visible text never repeats the word "workout".
- **Why:** The tab bar already provides the app bar; the title and the primary action belong there instead of a custom in-screen header. The spec fixes the user-visible result (title, "+" action, no repeated "workout"); the `headerRight` mechanism is an implementation choice recorded here.

### 10. Last tracked date on the card
- **Choice:** `PlanCard` gains `lastTrackedAt?: string`, the ISO `started_at` of the plan version's most recent **completed** session, absent when it has none. Sessions in progress count for nothing on the card: `getActivePlans()` builds its latest-session map from completed sessions only (`ended_at IS NOT NULL`), and that one map drives both the MRU sort and `lastTrackedAt`. The duration estimate already ignores in-progress sessions (`sessionDurationSeconds` is null without `ended_at`). `PlanCard` renders it as its own secondary row, "Last tracked 21 Oct" (`toLocaleDateString` with day + short month, plus the year when it is not the current year), above the separate "≈ 12 min" duration row. Both rows are always shown: without a session the date row reads "Never tracked", and without a completed session the duration row reads "No duration estimate" (neither repeats the word "workout").
- **Why:** A session in progress is not yet a workout that happened, so it should not reorder the list or change what the card reports; using one completed-only map for sort and date keeps them consistent service-side. Like MRU, it is per plan version: a plan just edited into a clone shows no date until the clone completes a session. This narrows the MRU rule to completed sessions; `guidelines/SPEC-LLM.md` (R-PLAN-MRU) and `implement-service-layer` carry the narrowed wording.

## Risks / Trade-offs

- [Destination screens are placeholders] → tap-to-track lands on the placeholder tracking screen and View/Edit land on placeholders; navigation resolves and the home-screen contract is complete. Accepted — full UX arrives with the respective screen changes; the routes and service contracts it needs already exist.
- [Startup popup on a device with an abandoned in-progress session prompts on every launch until resolved] → That is exactly the spec's intent: the in-progress session must be resolved (resume, complete, or discard).
- [`Alert.alert` styling is limited] → A custom modal can replace it later without touching the service contract or the spec.
- [Synchronous DB calls on the JS thread] → Already accepted project-wide (`implement-service-layer` design decision 3); the home screen's reads are small aggregate queries.

## Migration Plan

1. Add `src/components/plan-card.tsx` (presentational, props-driven; styled with `ThemedView`/`ThemedText` and `Colors`); add `PlanCard.lastTrackedAt` in the service and render it on the card (decision 10).
2. Update `src/app/(tabs)/_layout.tsx`: workouts tab options → `title: "Workout plans"` and a `headerRight` "+" create button (`src/components/create-button.tsx`).
3. Replace `src/app/(tabs)/workouts/index.tsx` (no in-screen header): card list state + `useFocusEffect` refetch, vertically centered empty state, startup popup, card tap wiring (guard → start/popup), long-press context menu (view/edit/delete + confirmation).
4. Verify: `npx tsc --noEmit` and `npx expo lint`, then a manual pass on a dev build — launch with an in-progress session (popup), card tap (starts session, pushes tracking), long-press (View/Edit/Delete; delete confirmation removes the card), create (new card appears after return), delete-all (vertically centered empty state), and confirm the app bar shows "Workout plans" with the "+" action.
- **Rollback:** revert the screen file and delete `src/components/plan-card.tsx`; services, DB, and other screens are untouched.

## Open Questions

- None blocking. The only deliberate minor choices (duration formatting, `Alert.alert` UI) are recorded in Decisions and do not affect the spec.
