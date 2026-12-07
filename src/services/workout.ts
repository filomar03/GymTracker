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
import { all, get, run, transaction } from "@/db/client";
import {
  deleteRow,
  getPlanWithExercises,
  getRow,
  insertRow,
  updateRow,
} from "@/db/repositories";
import type { PlanExerciseRow, WorkoutPlanRow } from "@/db/types";
import {
  chainColorSlots,
  countPlanSessions,
  estimateDurationSeconds,
  getChainIds,
  getChild,
  getPlanSessions,
} from "./chain";
import type { ExerciseBlock, PlanCard, PlanDetail, PlanInput } from "./types";

// ---------------------------------------------------------------------------
// Input handling (shared by create and modify)
// ---------------------------------------------------------------------------

/** Throws a descriptive error unless `input` can be stored as a plan. */
function validatePlanInput(input: PlanInput): void {
  if (input.title.trim() === "") throw new Error("A plan needs a title");
  // A plan with no exercises can't be tracked (R-PLAN-VALIDATE): refused
  // here, whatever the caller, before anything is written.
  if (input.exercises.length === 0) throw new Error("A plan needs at least one exercise");
  input.exercises.forEach((exercise, index) => {
    const label = `Exercise ${index + 1}`;
    if (exercise.name.trim() === "") throw new Error(`${label} needs a name`);
    if (!Number.isInteger(exercise.sets) || exercise.sets < 1) {
      throw new Error(`${label} (${exercise.name}) needs at least 1 set`);
    }
    if (!Number.isInteger(exercise.reps) || exercise.reps < 1) {
      throw new Error(`${label} (${exercise.name}) needs at least 1 rep`);
    }
    if (!Number.isInteger(exercise.rir) || exercise.rir < 0 || exercise.rir > 5) {
      throw new Error(`${label} (${exercise.name}) needs a RIR from 0 to 5`);
    }
    if (!Number.isInteger(exercise.restSecs) || exercise.restSecs < 0) {
      throw new Error(`${label} (${exercise.name}) needs a rest time of 0 seconds or more`);
    }
    if (!isValidSliderStep(exercise.sliderStep)) {
      throw new Error(`${label} (${exercise.name}) needs a slider step greater than 0`);
    }
  });
}

/** A slider step is a finite number greater than 0. */
function isValidSliderStep(step: unknown): step is number {
  return typeof step === "number" && Number.isFinite(step) && step > 0;
}

/** Blank tips are stored as NULL; anything else is kept exactly as given. */
function normalizeTips(tips: string | null): string | null {
  return tips === null || tips.trim() === "" ? null : tips;
}

/**
 * The `Exercise` row for `block`, per design decision 8: reuse the row
 * preferred by the caller (the plan's own exercises, so chain identity stays
 * stable), else an existing row with exactly the same name, else insert one.
 * When a row is reused, its slider step follows `block.sliderStep`, and its
 * tips follow `block.tips` when given (both belong to the exercise, not to one
 * plan version).
 */
function resolveExerciseId(block: ExerciseBlock, preferred: Map<string, number>): number {
  const name = block.name.trim();
  const reusable =
    preferred.get(name) ??
    get<{ id: number }>("SELECT id FROM Exercise WHERE name = ? ORDER BY id ASC LIMIT 1", [name])?.id;

  if (reusable === undefined) {
    return insertRow("Exercise", {
      name,
      tips: normalizeTips(block.tips ?? null),
      slider_step: block.sliderStep,
    });
  }
  const stored = getRow("Exercise", reusable);
  const tips = block.tips === undefined ? undefined : normalizeTips(block.tips);
  updateRow("Exercise", reusable, {
    tips: tips !== undefined && stored?.tips !== tips ? tips : undefined,
    slider_step: stored?.slider_step !== block.sliderStep ? block.sliderStep : undefined,
  });
  return reusable;
}

/** Insert `blocks` as the exercises of `planId`, positions 1..n in array order. */
function insertPlanExercises(
  planId: number,
  blocks: ExerciseBlock[],
  preferred: Map<string, number>,
): void {
  blocks.forEach((block, index) => {
    insertRow("WorkoutExercise", {
      exercise_id: resolveExerciseId(block, preferred),
      workout_id: planId,
      position: index + 1,
      sets: block.sets,
      reps: block.reps,
      rest_secs: block.restSecs,
      rir: block.rir,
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
    const planId = insertRow("WorkoutPlan", { title: input.title.trim(), parent_id: null, hidden: 0 });
    insertPlanExercises(planId, input.exercises, new Map());
    return planId;
  });
}

// ---------------------------------------------------------------------------
// modify
// ---------------------------------------------------------------------------

/** The plan, provided it is the active tail of its chain; throws otherwise. */
function requireActiveTail(planId: number, action: "modified" | "deleted"): WorkoutPlanRow {
  const plan = getRow("WorkoutPlan", planId);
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
        row.rir === block.rir &&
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
 * - Only tips and/or slider steps changed -> the shared `Exercise` rows are
 *   updated, no clone.
 *
 * Throws unless `planId` is the active tail of its chain.
 */
export function modifyPlan(planId: number, input: PlanInput): number {
  validatePlanInput(input);
  return transaction(() => {
    const plan = requireActiveTail(planId, "modified");
    const current = getPlanWithExercises(planId)?.exercises ?? [];
    const title = input.title.trim();
    const preferred = new Map(current.map((row) => [row.name, row.exercise_id]));

    if (sameExerciseList(current, input.exercises)) {
      if (title !== plan.title) updateRow("WorkoutPlan", planId, { title });
      // Same members: resolving them only syncs any edited tips and slider
      // steps on the shared rows.
      input.exercises.forEach((block) => resolveExerciseId(block, preferred));
      return planId;
    }

    const cloneId = insertRow("WorkoutPlan", { title, parent_id: planId, hidden: 0 });
    insertPlanExercises(cloneId, input.exercises, preferred);
    updateRow("WorkoutPlan", planId, { hidden: 1 });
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
  deleteRow("WorkoutPlan", plan.id);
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
      const plan: WorkoutPlanRow | null = getRow("WorkoutPlan", id);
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
      updateRow("WorkoutPlan", planId, { hidden: 1 });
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
 * Reactivate an archived plan:
 * - it has no child (it is the chain's tail, archived by a delete while it had
 *   sessions) -> it is un-hidden in place; the chain has no other active plan,
 *   so nothing else changes and it keeps its id and sessions;
 * - it has a child -> clone it (title, exercises with their original
 *   `exercise_id`s) as a child of its chain's current tail. The clone becomes
 *   the new active tail; the archived plan itself stays hidden and keeps its
 *   sessions. An old tail that was still active gets a child, so it is hidden
 *   too (one active plan per chain).
 *
 * Returns the id of the plan that is now active (the plan itself or the clone).
 *
 * Throws unless `planId` exists and is archived (hidden).
 */
export function reactivatePlan(planId: number): number {
  return transaction(() => {
    const found = getPlanWithExercises(planId);
    if (!found) throw new Error(`Plan ${planId} cannot be reactivated: it does not exist`);
    const { plan: archived, exercises } = found;
    if (archived.hidden === 0) {
      throw new Error(`Plan ${planId} cannot be reactivated: it is not archived`);
    }
    if (getChild(planId) === null) {
      updateRow("WorkoutPlan", planId, { hidden: 0 });
      return planId;
    }

    // A chain with a parent cycle has no root, so `getChainIds` is empty:
    // check that before reading its tail, so nothing undefined reaches SQL.
    const chain = getChainIds(planId);
    const tail = chain.length > 0 ? getRow("WorkoutPlan", chain[chain.length - 1]) : null;
    if (!tail) throw new Error(`Plan ${planId} cannot be reactivated: its chain is corrupt`);

    const cloneId = insertRow("WorkoutPlan", { title: archived.title, parent_id: tail.id, hidden: 0 });
    for (const { exercise_id, position, sets, reps, rest_secs, rir } of exercises) {
      insertRow("WorkoutExercise", { exercise_id, workout_id: cloneId, position, sets, reps, rest_secs, rir });
    }
    if (tail.hidden === 0) updateRow("WorkoutPlan", tail.id, { hidden: 1 });
    return cloneId;
  });
}

// ---------------------------------------------------------------------------
// reads
// ---------------------------------------------------------------------------

/**
 * Estimated duration of one plan version: the median duration, in seconds,
 * of its 10 most recent completed sessions; null when it has none
 * (R-PLAN-ESTIMATE).
 */
export function getEstimatedDuration(planId: number): number | null {
  return estimateDurationSeconds(getPlanSessions(planId));
}

/**
 * Every active plan (one per chain) as a ready-to-render card, most recently
 * trained last: plans with no completed session come first, by `id`
 * ascending, then latest completed session `started_at` ascending (ISO-8601
 * text sorts chronologically), ties by `id` ascending. A session in progress does
 * not move its plan.
 */
export function getActivePlans(): PlanCard[] {
  const plans = all<{ id: number; title: string; lastTrackedAt: string | null }>(
    `SELECT p.id, p.title, MAX(s.started_at) AS lastTrackedAt
     FROM WorkoutPlan p
     LEFT JOIN Session s ON s.workout_id = p.id AND s.ended_at IS NOT NULL
     WHERE p.hidden = 0
     GROUP BY p.id
     ORDER BY lastTrackedAt IS NOT NULL, lastTrackedAt ASC, p.id ASC`,
  );
  const slots = chainColorSlots();
  return plans.map((plan) => ({
    id: plan.id,
    title: plan.title,
    estimatedDurationSeconds: getEstimatedDuration(plan.id) ?? undefined,
    lastTrackedAt: plan.lastTrackedAt ?? undefined,
    // Every plan has a root (R-INV); a corrupt chain falls back to slot 0.
    colorSlot: slots.get(plan.id) ?? 0,
  }));
}

function toExerciseBlock(row: PlanExerciseRow): ExerciseBlock {
  return {
    name: row.name,
    tips: row.tips,
    sliderStep: row.slider_step,
    sets: row.sets,
    reps: row.reps,
    restSecs: row.rest_secs,
    rir: row.rir,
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
  const parent = plan.parent_id === null ? null : getRow("WorkoutPlan", plan.parent_id);
  return {
    id: plan.id,
    title: plan.title,
    parent: parent ? { id: parent.id, title: parent.title } : null,
    exercises: exercises.map(toExerciseBlock),
    archived: plan.hidden !== 0,
    canReactivateParent: parent !== null && parent.hidden !== 0,
    hasChild: getChild(plan.id) !== null,
  };
}

/**
 * The stored slider step of the exercise named `name` (compared after
 * trimming; the lowest id wins, as when a plan is saved), or undefined when no
 * exercise has that name. The plan form prefills a row's step with it.
 */
export function getExerciseSliderStep(name: string): number | undefined {
  const trimmed = name.trim();
  if (trimmed === "") return undefined;
  return get<{ slider_step: number }>(
    "SELECT slider_step FROM Exercise WHERE name = ? ORDER BY id ASC LIMIT 1",
    [trimmed],
  )?.slider_step;
}
