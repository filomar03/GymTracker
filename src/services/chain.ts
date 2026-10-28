/**
 * Shared version-chain reasoning for WorkoutService and TrackingService
 * (design.md decision 2). Read-only helpers: they return raw rows and never
 * enforce a rule themselves.
 *
 * A chain is the list of plans linked by `parent_id`: root (parent_id NULL)
 * first, tail (no child) last.
 */
import { all, get } from "@/db/client";
import { getPlan } from "@/db/repositories";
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
 * The full chain containing `planId`, ordered root -> tail. Empty when the
 * plan does not exist. Walks `parent_id` up to the root, then children down.
 */
export function getChain(planId: number): WorkoutPlanRow[] {
  const start = getPlan(planId);
  if (!start) return [];

  const seen = new Set<number>([start.id]);
  const chain: WorkoutPlanRow[] = [start];
  const visit = (plan: WorkoutPlanRow): void => {
    // The schema does not rule out cycles (two plans can point at each other
    // without breaking the unique parent index), so a corrupted database must
    // fail loudly instead of looping forever.
    if (seen.has(plan.id)) {
      throw new Error(`Corrupt plan chain: plan ${plan.id} appears twice`);
    }
    seen.add(plan.id);
  };

  // Up to the root.
  let current = start;
  while (current.parent_id !== null) {
    const parent = getPlan(current.parent_id);
    if (!parent) break;
    visit(parent);
    chain.unshift(parent);
    current = parent;
  }

  // Down to the tail.
  current = start;
  for (let child = getChild(current.id); child; child = getChild(current.id)) {
    visit(child);
    chain.push(child);
    current = child;
  }

  return chain;
}

/**
 * The chain's tail: the member with no child. When the chain has an active
 * plan (`hidden = 0`) that plan is always the tail; a chain whose tail was
 * soft-deleted is entirely archived and its tail is still its last member
 * (reactivation appends after it). Null when the plan does not exist.
 */
export function getTail(planId: number): WorkoutPlanRow | null {
  const chain = getChain(planId);
  return chain.length > 0 ? chain[chain.length - 1] : null;
}

/** Ids of every plan version in `planId`'s chain (root -> tail). */
export function getChainPlanIds(planId: number): number[] {
  return getChain(planId).map((plan) => plan.id);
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
  const row = get<{ n: number }>("SELECT COUNT(*) AS n FROM Session WHERE workout_id = ?", [
    planId,
  ]);
  return row?.n ?? 0;
}

/**
 * Latest `started_at` of a completed session per plan version, in one
 * aggregate query. Sessions in progress are ignored; plans without a
 * completed session are absent from the map.
 */
export function getLatestSessionPerPlan(planIds: number[]): Map<number, string> {
  if (planIds.length === 0) return new Map();
  const rows = all<{ workout_id: number; last_started_at: string }>(
    `SELECT workout_id, MAX(started_at) AS last_started_at
     FROM Session
     WHERE workout_id IN (${placeholders(planIds.length)}) AND ended_at IS NOT NULL
     GROUP BY workout_id`,
    planIds,
  );
  return new Map(rows.map((row) => [row.workout_id, row.last_started_at]));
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
  const durations: number[] = [];
  for (const session of sessions) {
    const seconds = sessionDurationSeconds(session);
    if (seconds !== null) durations.push(seconds);
  }
  if (durations.length === 0) return null;
  return durations.reduce((sum, seconds) => sum + seconds, 0) / durations.length;
}
