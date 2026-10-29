# Proposal

## Why

The plan view screen links to its parent version (R-VIEW-1), so a user can walk a chain of view screens (view → parent → grandparent …). Leaving the chain takes one Back tap per screen. A single control to close the whole chain makes this quick.

## What Changes

- Every plan view screen (`workouts/view/[programId]`) gets an **X** button in the app bar (header right).
- Tapping it pops every consecutive view screen at the top of the stack, and only those, returning to whatever screen opened the first view of the chain (home list, session detail, …).
- No change to Back behaviour, reactivation (which still returns one screen), or data/service layers.
- `guidelines/SPEC-LLM.md` (§8.4, new R-VIEW-5) and `guidelines/SPEC.md` are updated.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: the plan view screen gains a close-chain control.

## Impact

- `src/app/workouts/view/[programId].tsx` (header button) and possibly a small helper/hook for counting trailing view routes.
- Specs: `openspec/specs/progress-and-navigation`, `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
- Assumption: the X is shown on every view screen, including a chain of length 1 (where it behaves like Back).
