# Design

## Context

See proposal.md. The screen already scrolls to a card only once it has been laid out (`pendingRef` and `flushFocus`), so cards mounting late need no new scroll logic.

## Goals / Non-Goals

**Goals:** a cheap first frame for the tracking screen.

**Non-Goals:** placeholders on other screens; shimmer or fade effects; splitting the cards over several frames.

## Decisions

- **Gate only the exercise list on `useAfterTransition()`** (change 2). Header and footer are cheap, already loaded (change 3) and stop the layout from jumping.
- **Placeholder blocks are plain themed views** with one fixed height from the theme, one per loaded exercise. Matching each card's real height was rejected: it needs the layout this avoids.
- **Timers and the alarm stay in the hook**, unaffected by when the cards mount.

## Risks / Trade-offs

- [A visible swap from blocks to cards may look worse than the delay it replaces] → compare on the phone and let the user keep or drop it.
- [Building all cards after arrival delays an immediate tap] → judged in the same comparison.
