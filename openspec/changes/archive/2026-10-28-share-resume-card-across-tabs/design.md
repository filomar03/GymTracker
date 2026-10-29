# Design

## Context

`ResumeFooter` (`src/components/resume-card.tsx`) is rendered at the bottom of `WorkoutsHome` and `ProgressIndex`, each fed by its own `useInProgressSession()` call (state + refetch on focus). The tabs layout (`src/app/(tabs)/_layout.tsx`) now slides tab scenes with a custom `transitionSpec`/`sceneStyleInterpolator`; anything inside a scene moves with it. The Progress tab is a nested stack (`index`, `day/[date]`), the Workouts tab a stack with only `index`; all other detail routes are pushed on the root stack above `(tabs)`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One card instance outside the sliding scenes, sitting just above the tab bar.
- Card visible on the two tab roots only.
- Screens and card share one in-progress state.

**Non-Goals:**
- Changing the card's look, gestures, dialog, services, or schema.
- Animating the card's appearance/disappearance.

## Decisions

- **Render in the tab bar slot**: pass a `tabBar` prop to `Tabs` that renders `<ResumeFooter/>` stacked over the default bottom tab bar. The tab bar is outside the scenes, so the card inherits its stillness, and the scene area shrinks to sit above both. Alternative rejected: an absolutely positioned overlay in the layout, which would cover scroll content instead of resizing the scene. The exact tab-bar component and prop signature must be confirmed against the SDK 58 Expo Router docs (`https://docs.expo.dev/versions/v58.0.0/`) at apply time, since AGENTS.md warns APIs change between SDKs.
- **Shared state via context**: an `InProgressSessionProvider` in the tabs layout owns the `sessionInProgress()` value and `refresh`, refetching when the `(tabs)` route regains focus (returning from tracking). `useInProgressSession()` becomes a context reader with the same return shape (`inProgress`, `refresh`), so the two screens keep their call sites. Their own `useFocusEffect` for plans/days stays. Switching tabs does not change the session, so no refetch is needed there.
- **Visible only on tab roots**: the footer reads the active tab's nested route (`state` passed to the tab bar) and renders nothing when the Progress stack is on `day/[date]`. Screens pushed on the root stack cover the whole `(tabs)` navigator, so the card is already hidden there. Assumption: the card stays hidden on the day screen, matching the previous behaviour where only the two roots rendered it.
- **Remove per-screen footers**: delete `ResumeFooter` use and the wrapping `View`/flex layout in both screens where it only existed for the footer; `onChanged` is replaced by the context `refresh`, which also triggers each screen's own refetch through the existing focus-independent callback (screens still pass their data refresh to `showInProgressChoice` for the plan-card guard path). The card's hold dialog needs both the session refresh and the host screen's data refresh (plan order, highlighted days): the provider exposes a `subscribe`/version counter that screens use to refetch after the card's dialog completes or discards.
- **Guidelines**: R-HOME-8 and R-PROG-3 in `SPEC-LLM.md` and the matching text in `SPEC.md` are reworded in the apply stage; behaviour otherwise unchanged.

## Risks / Trade-offs

- [Custom `tabBar` replaces the default bar's styling and the `TabBarButton` ripple] → Wrap the default bar rather than reimplement it, and check on device that the bar looks unchanged.
- [Card's hold dialog must refresh the active screen's data, no longer owned by that screen] → Provider-level change counter that both screens observe; verify plan order and calendar highlights update after Complete/Discard.
- [Stale session if the layout does not refocus] → `(tabs)` focus refetch covers returning from tracking, the only place a session starts or ends outside the dialog.
- [Layout shift when the card appears] → Accepted; the scene simply resizes.

## Open Questions

- Whether the footer should also show on the Progress day screen. Defaulting to hidden; trivial to flip.
