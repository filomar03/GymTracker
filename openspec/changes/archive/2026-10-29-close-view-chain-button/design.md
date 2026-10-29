# Design

## Context

View screens are routes of the root stack (`src/app/_layout.tsx`), pushed via `router.push('/workouts/view/<id>')` from the home list, the session detail screen, and the parent link in the view screen itself. A chain is therefore a run of consecutive `workouts/view/[programId]` entries on top of the root stack.

## Goals / Non-Goals

**Goals:**
- One-tap exit from a view chain, popping exactly the trailing view routes.

**Non-Goals:**
- Changing Back, reactivation navigation, or other screens' headers.
- Hiding the X when the chain has length 1.

## Decisions

- **Count trailing view routes from the stack state**, then call `router.dismiss(count)`. Read the stack with `useNavigationState` (or `navigation.getState()` at press time) and count consecutive routes from the top whose `name` is `workouts/view/[programId]`. Alternative considered: `router.dismissTo(<origin>)` — rejected since the origin differs (home, session) and is not known to the view screen.
- **Evaluate at press time**, not render time, so the count is correct even if the stack changed.
- **Header button** set via `Stack.Screen options={{ headerRight }}` inside the view screen (or in `_layout.tsx`), using an `expo-symbols` `xmark` icon with `accessibilityLabel="Close"`, matching the existing icon convention.
- Expo SDK 58: before implementing, confirm the `router.dismiss(count)` signature in the SDK 58 Expo Router docs.

## Risks / Trade-offs

- A deep link opening a view as the only stack entry leaves `dismiss` with nothing beneath; fall back to `router.back()`/home if `router.canGoBack()` is false.
