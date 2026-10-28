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
 * the stored timestamps are unusable (unparsable, or ended before started).
 */
export function sessionDurationSeconds(session: Timed): number | null {
  if (session.ended_at === null) return null;
  const ms = Date.parse(session.ended_at) - Date.parse(session.started_at);
  return Number.isFinite(ms) && ms >= 0 ? ms / 1000 : null;
}

/**
 * Average duration, in seconds, of the completed sessions in `sessions`;
 * in-progress sessions are ignored. Null when none is completed. Shared by
 * both services (SPEC §4.1 / §4.2).
 */
export function estimateDurationSeconds(sessions: Timed[]): number | null {
  const durations = sessions.map(sessionDurationSeconds).filter((seconds) => seconds !== null);
  if (durations.length === 0) return null;
  return durations.reduce((sum, seconds) => sum + seconds, 0) / durations.length;
}
