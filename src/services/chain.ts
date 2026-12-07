/**
 * Shared version-chain reasoning for WorkoutService and TrackingService
 * (design.md decision 2). Read-only helpers: they return raw rows and never
 * enforce a rule themselves.
 *
 * A chain is the list of plans linked by `parent_id`: root (parent_id NULL)
 * first, tail (no child) last.
 */
import { all, get } from "@/db/client";
import type { SessionRow, WorkoutPlanRow } from "@/db/types";

/** `?, ?, ?` — placeholder list for an `IN (...)` clause. */
export function placeholders(count: number): string {
  return new Array(count).fill("?").join(", ");
}

/** The plan whose `parent_id` is `planId`, or null. At most one exists (unique index). */
export function getChild(planId: number): WorkoutPlanRow | null {
  return get<WorkoutPlanRow>("SELECT * FROM WorkoutPlan WHERE parent_id = ?", [planId]);
}

/**
 * Ids of every plan version in `planId`'s chain, root -> tail. Empty when the
 * plan does not exist. Climbs `parent_id` to the root, then walks children
 * down from it; `UNION` stops the climb on a (corrupt) cycle, whose plans
 * have no root and so yield an empty chain.
 */
export function getChainIds(planId: number): number[] {
  return all<{ id: number }>(
    `WITH RECURSIVE
       up(id, parent_id) AS (
         SELECT id, parent_id FROM WorkoutPlan WHERE id = ?
         UNION
         SELECT p.id, p.parent_id FROM WorkoutPlan p JOIN up ON p.id = up.parent_id
       ),
       down(id, depth) AS (
         SELECT id, 0 FROM up WHERE parent_id IS NULL
         UNION ALL
         SELECT p.id, down.depth + 1 FROM WorkoutPlan p JOIN down ON p.parent_id = down.id
       )
     SELECT id FROM down ORDER BY depth`,
    [planId],
  ).map((row) => row.id);
}

/**
 * Every plan id mapped to its chain's colour slot (R-PLAN-COLOR): the 0-based
 * rank, by id, of the chain's root among all roots (plans without a parent,
 * hidden ones included). Never stored: clones, renames, archiving and
 * reactivation keep every slot; only removing a root row (a never-tracked
 * plan's hard delete) shifts the chains after it. Walks down from each root,
 * so plans on a (corrupt) cycle, which has no root, get no slot.
 */
export function chainColorSlots(): Map<number, number> {
  const rows = all<{ id: number; slot: number }>(
    `WITH RECURSIVE
       roots(id, slot) AS (
         SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 FROM WorkoutPlan WHERE parent_id IS NULL
       ),
       members(id, slot) AS (
         SELECT id, slot FROM roots
         UNION ALL
         SELECT p.id, m.slot FROM WorkoutPlan p JOIN members m ON p.parent_id = m.id
       )
     SELECT id, slot FROM members`,
  );
  return new Map(rows.map((row) => [row.id, row.slot]));
}

/** Sessions recorded on exactly this plan version, oldest first. */
export function getPlanSessions(planId: number): SessionRow[] {
  return all<SessionRow>(
    "SELECT * FROM Session WHERE workout_id = ? ORDER BY started_at ASC, id ASC",
    [planId],
  );
}

/** Number of sessions recorded on exactly this plan version. */
export function countPlanSessions(planId: number): number {
  return get<{ n: number }>("SELECT COUNT(*) AS n FROM Session WHERE workout_id = ?", [planId])?.n ?? 0;
}

type Timed = Pick<SessionRow, "started_at" | "ended_at">;

/**
 * Duration of a completed session in seconds
 * (`(ended_at - started_at) / 1000`), or null while it is in progress or when
 * the stored timestamps are unusable: unparsable, or ended before or at the
 * start (completing after the clock moved back stores the start as the end).
 */
export function sessionDurationSeconds(session: Timed): number | null {
  if (session.ended_at === null) return null;
  const ms = Date.parse(session.ended_at) - Date.parse(session.started_at);
  return Number.isFinite(ms) && ms > 0 ? ms / 1000 : null;
}

/** How many of a plan's most recent completed sessions its estimate looks at. */
export const ESTIMATE_WINDOW = 10;

/**
 * Median duration, in seconds, of the {@link ESTIMATE_WINDOW} most recent
 * completed sessions in `sessions` (the mean of the middle pair for an even
 * count). `sessions` must be in start order, oldest first, as
 * `getPlanSessions` returns them. In-progress and unusable sessions (ended
 * before or when they started) are left out before the window is taken, so they never
 * take a place. Null when none is completed. Shared by both services
 * (R-PLAN-ESTIMATE).
 */
export function estimateDurationSeconds(sessions: Timed[]): number | null {
  const durations = sessions.map(sessionDurationSeconds).filter((seconds) => seconds !== null);
  if (durations.length === 0) return null;
  const recent = durations.slice(-ESTIMATE_WINDOW).sort((a, b) => a - b);
  const middle = Math.floor(recent.length / 2);
  return recent.length % 2 === 1 ? recent[middle] : (recent[middle - 1] + recent[middle]) / 2;
}
