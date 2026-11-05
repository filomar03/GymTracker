/**
 * The consistency checker: SQL and plain reads, independent of the code under
 * test (design D4). The global `afterEach` runs it, so every test is checked;
 * multi-step tests also call it between steps.
 */
import { sql } from "./db";

export const CHECKS = [
  "foreign-keys",
  "integrity",
  "R-INV-1",
  "R-INV-2",
  "R-INV-3",
  "R-INV-4",
  "chain-acyclic",
  "positions",
  "session-shape",
  "set-indexes",
  "weights",
  "reps",
  "feedback",
  "names",
  "ended-before-started",
] as const;

export type CheckName = (typeof CHECKS)[number];

export interface Violation {
  check: CheckName;
  detail: string;
}

interface PlanRow {
  id: number;
  title: string;
  parent_id: number | null;
  hidden: number;
}

/** The ancestors of a plan, itself first; `cycle` when the walk meets itself. */
function walkUp(plan: PlanRow, byId: Map<number, PlanRow>): { path: number[]; cycle: boolean } {
  const path = [plan.id];
  const seen = new Set(path);
  let parent = plan.parent_id;
  while (parent !== null) {
    if (seen.has(parent)) return { path, cycle: true };
    const next = byId.get(parent);
    if (!next) break;
    seen.add(parent);
    path.push(parent);
    parent = next.parent_id;
  }
  return { path, cycle: false };
}

/** Whether `values` are exactly 1..`values.length`, whatever the order. */
function runsFromOne(values: number[]): boolean {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.every((value, index) => value === index + 1);
}

function groupBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

const RUNNERS: Record<CheckName, () => string[]> = {
  "foreign-keys": () =>
    sql<{ table: string; rowid: number; parent: string }>("PRAGMA foreign_key_check").map(
      (row) => `${row.table} row ${row.rowid} references a missing ${row.parent}`,
    ),

  integrity: () =>
    sql<{ integrity_check: string }>("PRAGMA integrity_check")
      .map((row) => row.integrity_check)
      .filter((result) => result !== "ok"),

  "R-INV-1": () => {
    const plans = sql<PlanRow>("SELECT * FROM WorkoutPlan WHERE parent_id IS NOT NULL ORDER BY id");
    return [...groupBy(plans, (plan) => plan.parent_id)]
      .filter(([, children]) => children.length > 1)
      .map(([parent, children]) => `plans ${children.map((p) => p.id).join(", ")} share parent ${parent}`);
  },

  "R-INV-2": () => {
    const plans = sql<PlanRow>("SELECT * FROM WorkoutPlan ORDER BY id");
    const byId = new Map(plans.map((plan) => [plan.id, plan]));
    const active = plans.filter((plan) => plan.hidden === 0);
    const out: string[] = [];
    const parents = new Set(plans.map((plan) => plan.parent_id));
    for (const plan of active) {
      if (parents.has(plan.id)) out.push(`active plan ${plan.id} has a child`);
    }
    const roots = groupBy(active, (plan) => {
      const { path } = walkUp(plan, byId);
      return path[path.length - 1];
    });
    for (const [root, members] of roots) {
      if (members.length > 1) {
        out.push(`chain of plan ${root} has ${members.length} active plans: ${members.map((p) => p.id).join(", ")}`);
      }
    }
    return out;
  },

  "R-INV-3": () =>
    sql<{ id: number }>(
      `SELECT p.id FROM WorkoutPlan p
       WHERE p.hidden <> 0
         AND NOT EXISTS (SELECT 1 FROM Session s WHERE s.workout_id = p.id)
         AND NOT EXISTS (SELECT 1 FROM WorkoutPlan c WHERE c.parent_id = p.id)
       ORDER BY p.id`,
    ).map((row) => `hidden plan ${row.id} has neither a session nor a child`),

  "R-INV-4": () => {
    const open = sql<{ id: number }>("SELECT id FROM Session WHERE ended_at IS NULL ORDER BY id");
    return open.length > 1 ? [`sessions ${open.map((row) => row.id).join(", ")} are all in progress`] : [];
  },

  "chain-acyclic": () => {
    const plans = sql<PlanRow>("SELECT * FROM WorkoutPlan ORDER BY id");
    const byId = new Map(plans.map((plan) => [plan.id, plan]));
    return plans.filter((plan) => walkUp(plan, byId).cycle).map((plan) => `plan ${plan.id} is on a parent cycle`);
  },

  positions: () => {
    const rows = sql<{ id: number; workout_id: number; position: number }>(
      "SELECT id, workout_id, position FROM WorkoutExercise ORDER BY id",
    );
    return [...groupBy(rows, (row) => row.workout_id)]
      .filter(([, group]) => !runsFromOne(group.map((row) => row.position)))
      .map(
        ([plan, group]) =>
          `plan ${plan} has positions ${group.map((row) => row.position).join(", ")} on rows ${group.map((row) => row.id).join(", ")}`,
      );
  },

  "session-shape": () => {
    const out = sql<{ id: number; session_id: number; wk_ex_id: number }>(
      `SELECT se.id, se.session_id, se.wk_ex_id
       FROM SessionExercise se
       JOIN Session s ON s.id = se.session_id
       JOIN WorkoutExercise we ON we.id = se.wk_ex_id
       WHERE we.workout_id <> s.workout_id
       ORDER BY se.id`,
    ).map((row) => `session exercise ${row.id} of session ${row.session_id} uses another plan's row ${row.wk_ex_id}`);
    const counts = sql<{ session_id: number; planned: number; recorded: number; distinct_rows: number }>(
      `SELECT s.id AS session_id,
         (SELECT COUNT(*) FROM WorkoutExercise we WHERE we.workout_id = s.workout_id) AS planned,
         (SELECT COUNT(*) FROM SessionExercise se WHERE se.session_id = s.id) AS recorded,
         (SELECT COUNT(DISTINCT se.wk_ex_id) FROM SessionExercise se WHERE se.session_id = s.id) AS distinct_rows
       FROM Session s ORDER BY s.id`,
    );
    for (const row of counts) {
      if (row.planned !== row.recorded || row.planned !== row.distinct_rows) {
        out.push(`session ${row.session_id} has ${row.recorded} exercises (${row.distinct_rows} distinct) for ${row.planned} planned`);
      }
    }
    return out;
  },

  // A completed session holds sets 1..n of every exercise. One in progress
  // holds the sets performed so far: a prefix in plan order (every set of the
  // exercises before, then sets 1..k of one exercise, then nothing).
  "set-indexes": () => {
    const planned = sql<{ id: number; session_id: number; sets: number; ended_at: string | null }>(
      `SELECT se.id, se.session_id, we.sets, s.ended_at
       FROM SessionExercise se
       JOIN WorkoutExercise we ON we.id = se.wk_ex_id
       JOIN Session s ON s.id = se.session_id
       ORDER BY se.session_id, we.position, se.id`,
    );
    const rows = sql<{ sess_ex_id: number; set_idx: number }>("SELECT sess_ex_id, set_idx FROM SessionSet ORDER BY id");
    const bySessionExercise = groupBy(rows, (row) => row.sess_ex_id);
    const out: string[] = [];
    for (const exercises of groupBy(planned, (row) => row.session_id).values()) {
      // Whether an earlier exercise of this in-progress session is unfinished.
      let open = false;
      for (const { id, sets, ended_at } of exercises) {
        const indexes = (bySessionExercise.get(id) ?? []).map((row) => row.set_idx);
        const prefix = indexes.length <= sets && runsFromOne(indexes);
        const ok = ended_at !== null ? prefix && indexes.length === sets : prefix && (!open || indexes.length === 0);
        if (!ok) out.push(`session exercise ${id} has set indexes [${indexes.join(", ")}] for ${sets} planned sets`);
        if (indexes.length < sets) open = true;
      }
    }
    return out;
  },

  weights: () =>
    sql<{ id: number; weight: unknown }>("SELECT id, weight FROM SessionSet ORDER BY id").flatMap(({ id, weight }) => {
      const valid =
        typeof weight === "number" &&
        Number.isFinite(weight) &&
        weight >= 0 &&
        Math.round(weight * 1000) / 1000 === weight;
      return valid ? [] : [`set ${id} holds weight ${String(weight)}`];
    }),

  reps: () =>
    sql<{ id: number; reps: unknown }>("SELECT id, reps FROM SessionSet ORDER BY id").flatMap(({ id, reps }) =>
      Number.isInteger(reps) && (reps as number) >= 0 ? [] : [`set ${id} holds reps ${String(reps)}`],
    ),

  feedback: () =>
    sql<{ id: number; feedback: string }>(
      "SELECT id, feedback FROM SessionExercise WHERE feedback IS NOT NULL ORDER BY id",
    ).flatMap(({ id, feedback }) =>
      feedback.trim() === "" ? [`session exercise ${id} holds blank feedback ${JSON.stringify(feedback)}`] : [],
    ),

  names: () => {
    const bad = (text: string) => text.trim() === "" || text !== text.trim();
    return [
      ...sql<{ id: number; title: string }>("SELECT id, title FROM WorkoutPlan ORDER BY id")
        .filter((row) => bad(row.title))
        .map((row) => `plan ${row.id} has title ${JSON.stringify(row.title)}`),
      ...sql<{ id: number; name: string }>("SELECT id, name FROM Exercise ORDER BY id")
        .filter((row) => bad(row.name))
        .map((row) => `exercise ${row.id} has name ${JSON.stringify(row.name)}`),
    ];
  },

  "ended-before-started": () =>
    sql<{ id: number; started_at: string; ended_at: string }>(
      "SELECT id, started_at, ended_at FROM Session WHERE ended_at IS NOT NULL AND ended_at < started_at ORDER BY id",
    ).map((row) => `session ${row.id} ends at ${row.ended_at}, before its start ${row.started_at}`),
};

let allowed = new Set<CheckName>();

/** Opts this test out of the named checks only; there is no way to opt out of all of them at once. */
export function allowInconsistentDb(...checks: CheckName[]): void {
  allowed = new Set([...allowed, ...checks]);
}

export function resetInconsistencyAllowance(): void {
  allowed = new Set();
}

/** Every violation found, whatever `allowInconsistentDb` says. */
export function findViolations(): Violation[] {
  return CHECKS.flatMap((check) => RUNNERS[check]().map((detail) => ({ check, detail })));
}

/** Throws, listing every violation and its row ids, unless the database is consistent. */
export function assertDbConsistent(): void {
  const violations = findViolations().filter((violation) => !allowed.has(violation.check));
  if (violations.length > 0) {
    throw new Error(
      `Database inconsistent:\n${violations.map((v) => `  ${v.check}: ${v.detail}`).join("\n")}`,
    );
  }
}
