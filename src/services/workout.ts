/**
 * WorkoutService: the plan lifecycle (SPEC §4.1, `workout-plans` capability).
 *
 * Owns create / modify-as-clone / delete (soft vs hard, with invariant-driven
 * propagation) / deferred hard delete / reactivate / MRU listing / detail
 * reads, and returns screen-ready view models. Operations that touch more
 * than one row run inside `transaction` so the chain invariant is never left
 * broken mid-write.
 *
 * Chain invariant (I1): a plan may not be hidden while it has neither a
 * tracked session nor a child.
 */
import { all, run, transaction } from "@/db/client";
import {
  deletePlan as deletePlanRow,
  getExercise,
  getPlan,
  getPlanWithExercises,
  insertExercise,
  insertPlan,
  insertWorkoutExercise,
  updateExercise,
  updatePlan,
} from "@/db/repositories";
import type { WorkoutExerciseRow, WorkoutPlanRow } from "@/db/types";
import {
  countPlanSessions,
  estimateDurationSeconds,
  getChild,
  getLatestSessionPerPlan,
  getPlanSessions,
  getTail,
} from "./chain";
import type { ExerciseBlock, PlanCard, PlanDetail, PlanInput } from "./types";

type PlanExerciseRow = WorkoutExerciseRow & { name: string; tips: string | null };

// ---------------------------------------------------------------------------
// Input handling (shared by create and modify)
// ---------------------------------------------------------------------------

/** Throws a descriptive error unless `input` can be stored as a plan. */
function validatePlanInput(input: PlanInput): void {
  if (input.title.trim() === "") throw new Error("A plan needs a title");
  input.exercises.forEach((exercise, index) => {
    const label = `Exercise ${index + 1}`;
    if (exercise.name.trim() === "") throw new Error(`${label} needs a name`);
    if (!Number.isInteger(exercise.sets) || exercise.sets < 1) {
      throw new Error(`${label} (${exercise.name}) needs at least 1 set`);
    }
    if (!Number.isInteger(exercise.reps) || exercise.reps < 1) {
      throw new Error(`${label} (${exercise.name}) needs at least 1 rep`);
    }
    if (!Number.isInteger(exercise.restSecs) || exercise.restSecs < 0) {
      throw new Error(`${label} (${exercise.name}) needs a rest time of 0 seconds or more`);
    }
  });
}

/** Blank tips are stored as NULL; anything else is kept exactly as given. */
function normalizeTips(tips: string | null): string | null {
  return tips === null || tips.trim() === "" ? null : tips;
}

/**
 * The `Exercise` row for `block`, per design decision 8: reuse the row
 * preferred by the caller (the plan's own exercises, so chain identity stays
 * stable), else an existing row with exactly the same name, else insert one.
 * When a row is reused and `block.tips` is given, the row's tips follow it
 * (tips belong to the exercise, not to one plan version).
 */
function resolveExerciseId(block: ExerciseBlock, preferred: Map<string, number>): number {
  const name = block.name.trim();
  const reusable =
    preferred.get(name) ??
    all<{ id: number }>("SELECT id FROM Exercise WHERE name = ? ORDER BY id ASC LIMIT 1", [name])[0]
      ?.id;

  if (reusable === undefined) {
    return insertExercise({ name, tips: normalizeTips(block.tips ?? null) });
  }
  if (block.tips !== undefined) {
    const tips = normalizeTips(block.tips);
    if (getExercise(reusable)?.tips !== tips) updateExercise(reusable, { tips });
  }
  return reusable;
}

/** Insert `blocks` as the exercises of `planId`, positions 1..n in array order. */
function insertPlanExercises(
  planId: number,
  blocks: ExerciseBlock[],
  preferred: Map<string, number>,
): void {
  blocks.forEach((block, index) => {
    insertWorkoutExercise({
      exercise_id: resolveExerciseId(block, preferred),
      workout_id: planId,
      position: index + 1,
      sets: block.sets,
      reps: block.reps,
      rest_secs: block.restSecs,
    });
  });
}

// ---------------------------------------------------------------------------
// create
// ---------------------------------------------------------------------------

/**
 * Create a new chain root: active (`hidden = 0`), `parent_id` NULL, with its
 * exercises in array order. Returns the new plan id.
 */
export function createPlan(input: PlanInput): number {
  validatePlanInput(input);
  return transaction(() => {
    const planId = insertPlan({ title: input.title.trim(), parent_id: null, hidden: 0 });
    insertPlanExercises(planId, input.exercises, new Map());
    return planId;
  });
}

// ---------------------------------------------------------------------------
// modify
// ---------------------------------------------------------------------------

/** The plan, provided it is the active tail of its chain; throws otherwise. */
function requireActiveTail(planId: number, action: "modified" | "deleted"): WorkoutPlanRow {
  const plan = getPlan(planId);
  if (!plan) throw new Error(`Plan ${planId} cannot be ${action}: it does not exist`);
  if (plan.hidden !== 0 || getChild(planId) !== null) {
    throw new Error(
      `Plan ${planId} cannot be ${action}: only the active tail of a chain can be ${action}`,
    );
  }
  return plan;
}

/** True when `incoming` describes exactly the stored exercise list (members, order, sets, reps, rest). */
function sameExerciseList(current: PlanExerciseRow[], incoming: ExerciseBlock[]): boolean {
  return (
    current.length === incoming.length &&
    current.every((row, index) => {
      const block = incoming[index];
      return (
        row.name === block.name.trim() &&
        row.sets === block.sets &&
        row.reps === block.reps &&
        row.rest_secs === block.restSecs
      );
    })
  );
}

/**
 * Save `input` over the active tail `planId`. Returns the id of the plan that
 * is active afterwards.
 *
 * - Exercise list changed (members, order, or any exercise's sets / reps /
 *   rest) -> modify-as-clone: the clone becomes the new tail, the original is
 *   hidden, and exercises keep their `exercise_id` (matched by name) so chain
 *   history survives. Past sessions stay attached to the unchanged original.
 * - Only the title changed -> updated in place, no clone, same id.
 * - Only tips changed -> the shared `Exercise` rows are updated, no clone.
 *
 * Throws unless `planId` is the active tail of its chain.
 */
export function modifyPlan(planId: number, input: PlanInput): number {
  validatePlanInput(input);
  return transaction(() => {
    const plan = requireActiveTail(planId, "modified");
    const current = (getPlanWithExercises(planId)?.exercises ?? []) as PlanExerciseRow[];
    const title = input.title.trim();
    const preferred = new Map(current.map((row) => [row.name, row.exercise_id]));

    if (sameExerciseList(current, input.exercises)) {
      if (title !== plan.title) updatePlan(planId, { title });
      // Same members: resolving them only syncs any edited tips on the shared rows.
      input.exercises.forEach((block) => resolveExerciseId(block, preferred));
      return planId;
    }

    const cloneId = insertPlan({ title, parent_id: planId, hidden: 0 });
    insertPlanExercises(cloneId, input.exercises, preferred);
    updatePlan(planId, { hidden: 1 });
    return cloneId;
  });
}

// ---------------------------------------------------------------------------
// delete (soft vs hard) and deferred hard delete
// ---------------------------------------------------------------------------

/**
 * Remove a plan and its WorkoutExercise rows. The caller guarantees the plan
 * has no sessions and no child. Returns the plan's `parent_id`.
 */
function removePlanRows(plan: WorkoutPlanRow): number | null {
  run("DELETE FROM WorkoutExercise WHERE workout_id = ?", [plan.id]);
  deletePlanRow(plan.id);
  return plan.parent_id;
}

/**
 * Deferred hard delete: enforce the chain invariant (I1) starting at
 * `planId`. A plan that is hidden with no tracked session and no child must
 * not exist, so it is hard-deleted; its parent may then be in the same
 * situation, so the walk continues upward and stops at the first plan that
 * still satisfies I1 (active, has a session, or has a child).
 *
 * Called after a tail is hard-deleted and after a session is removed
 * (`deleteSession`). Safe to call on any plan id, including a missing one.
 */
export function runDeferredHardDelete(planId: number): void {
  transaction(() => {
    let id: number | null = planId;
    while (id !== null) {
      const plan: WorkoutPlanRow | null = getPlan(id);
      if (!plan || plan.hidden === 0) return;
      if (getChild(plan.id) !== null || countPlanSessions(plan.id) > 0) return;
      id = removePlanRows(plan);
    }
  });
}

/**
 * Delete an active tail. The service decides how (one user action, no
 * soft/hard distinction for the caller):
 * - the tail has tracked sessions -> hidden (archived); its sessions remain
 *   and nothing else in the chain is touched;
 * - no sessions -> hard-deleted with its WorkoutExercise rows, then I1 forces
 *   hard-deletion of session-less ancestors upward until one has a session.
 *
 * Throws unless `planId` is the active tail of its chain.
 */
export function deletePlan(planId: number): void {
  transaction(() => {
    const plan = requireActiveTail(planId, "deleted");
    if (countPlanSessions(planId) > 0) {
      updatePlan(planId, { hidden: 1 });
      return;
    }
    const parentId = removePlanRows(plan);
    if (parentId !== null) runDeferredHardDelete(parentId);
  });
}

// ---------------------------------------------------------------------------
// reactivate
// ---------------------------------------------------------------------------

/**
 * Reactivate an archived plan: clone it (title, exercises with their original
 * `exercise_id`s) as a child of its chain's current tail. The clone becomes
 * the new active tail; the archived plan itself stays hidden and keeps its
 * sessions. An old tail that was still active gets a child, so it is hidden
 * too (one active plan per chain). Returns the clone's id.
 *
 * Throws unless `planId` exists and is archived (hidden).
 */
export function reactivatePlan(planId: number): number {
  return transaction(() => {
    const archived = getPlan(planId);
    if (!archived) throw new Error(`Plan ${planId} cannot be reactivated: it does not exist`);
    if (archived.hidden === 0) {
      throw new Error(`Plan ${planId} cannot be reactivated: it is not archived`);
    }
    const tail = getTail(planId) as WorkoutPlanRow; // exists: the plan itself is in the chain
    const source = getPlanWithExercises(planId)?.exercises ?? [];

    const cloneId = insertPlan({ title: archived.title, parent_id: tail.id, hidden: 0 });
    for (const row of source) {
      insertWorkoutExercise({
        exercise_id: row.exercise_id,
        workout_id: cloneId,
        position: row.position,
        sets: row.sets,
        reps: row.reps,
        rest_secs: row.rest_secs,
      });
    }
    if (tail.hidden === 0) updatePlan(tail.id, { hidden: 1 });
    return cloneId;
  });
}

// ---------------------------------------------------------------------------
// reads
// ---------------------------------------------------------------------------

/**
 * Estimated duration of one plan version: the average duration, in seconds,
 * of its completed sessions; null when it has none (SPEC §4.1).
 */
export function getEstimatedDuration(planId: number): number | null {
  return estimateDurationSeconds(getPlanSessions(planId));
}

function toPlanCard(plan: WorkoutPlanRow, lastTrackedAt: string | undefined): PlanCard {
  const card: PlanCard = { id: plan.id, title: plan.title };
  const estimated = getEstimatedDuration(plan.id);
  if (estimated !== null) card.estimatedDurationSeconds = estimated;
  if (lastTrackedAt !== undefined) card.lastTrackedAt = lastTrackedAt;
  return card;
}

/**
 * Every active plan (one per chain) as a ready-to-render card, most recently
 * trained first: latest completed session `started_at` descending, ties by
 * `id` ascending; plans with no completed session come last, by `id`
 * ascending. A session in progress does not move its plan.
 */
export function getActivePlans(): PlanCard[] {
  const plans = all<WorkoutPlanRow>("SELECT * FROM WorkoutPlan WHERE hidden = 0 ORDER BY id ASC");
  const latest = getLatestSessionPerPlan(plans.map((plan) => plan.id));

  // ISO-8601 timestamps compare correctly as text.
  plans.sort((a, b) => {
    const lastA = latest.get(a.id);
    const lastB = latest.get(b.id);
    if (lastA !== undefined && lastB !== undefined) {
      return lastA === lastB ? a.id - b.id : lastA < lastB ? 1 : -1;
    }
    if (lastA !== undefined) return -1;
    if (lastB !== undefined) return 1;
    return a.id - b.id;
  });

  return plans.map((plan) => toPlanCard(plan, latest.get(plan.id)));
}

function toExerciseBlock(row: PlanExerciseRow): ExerciseBlock {
  return {
    name: row.name,
    tips: row.tips,
    sets: row.sets,
    reps: row.reps,
    restSecs: row.rest_secs,
  };
}

/**
 * Ready-to-render detail of any plan version, active or archived (archived
 * plans are read-only): title, parent link, exercises in position order,
 * whether the plan itself is archived (so it can be reactivated), and whether
 * its archived parent can be. Null when the plan does not exist.
 */
export function getPlanDetail(planId: number): PlanDetail | null {
  const found = getPlanWithExercises(planId);
  if (!found) return null;

  const { plan, exercises } = found;
  const parent = plan.parent_id === null ? null : getPlan(plan.parent_id);
  return {
    id: plan.id,
    title: plan.title,
    parent: parent ? { id: parent.id, title: parent.title } : null,
    exercises: exercises.map(toExerciseBlock),
    archived: plan.hidden !== 0,
    canReactivateParent: parent !== null && parent.hidden !== 0,
  };
}
