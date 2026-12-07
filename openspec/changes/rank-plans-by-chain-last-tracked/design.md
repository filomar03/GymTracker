# Design

## Context

`getActivePlans` joins `Session` on `workout_id = p.id` and takes `MAX(started_at)` per plan, so only sessions on that exact version count. `chainColorSlots()` in `chain.ts` already walks each chain from its root with a recursive CTE, assigning every member its root's slot. See proposal.md.

## Goals / Non-Goals

**Goals:**
- Date and order of an active plan come from its whole chain, including hidden versions.

**Non-Goals:**
- Estimated duration, session history, seeds and colours are unchanged.
- No new stored column: the date is computed, like the colour slot.

## Decisions

- **Use the chain root as the grouping key, computed in the same recursive CTE style** (members of each root), then `MAX(started_at)` over completed sessions of all members, joined back to the active plan. Alternative: store a `last_tracked_at` on the plan and copy it on clone; rejected, it is state that goes stale when sessions are deleted or edited.
- **Deleting a session recomputes naturally**, since nothing is stored.
- **Estimated duration stays per version.** The user asked about "last tracked and sorted position" only, and a modified plan's duration from old exercises would mislead. Alternative: chain-wide estimate; easy to adopt later if wanted.
- **Corrupt chains** (a cycle, no root) fall back to the plan's own sessions, as they already get slot 0.
- **Tie-break and never-tracked order stay by plan id.**

## Risks / Trade-offs

- [A reactivated or cloned version shows a date from sessions it never ran] → intended: the date means the programme was last trained.
- [SQ-02 encoded the old rule as spec behaviour] → rewrite it and its catalogue entry; no `KB-n` bug, this is a spec change.

## Open Questions

- Whether the estimate should also become chain-wide; deferred, changes only one query.
