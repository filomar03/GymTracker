/**
 * Seeded random operation sequences (design D8). A failure names the seed, the
 * step and the operation; `TEST_SEEDS=1,2 npx jest random-sequences` reruns seeds.
 * The clock moves forward, and now and then back (up to two hours).
 */
import {
  completeSession,
  deleteSession,
  setFeedback,
  startSession,
  updateSet,
} from "@/services/tracking";
import type { PlanInput } from "@/services/types";
import {
  createPlan,
  deletePlan,
  modifyPlan,
  reactivatePlan,
  runDeferredHardDelete,
} from "@/services/workout";

import { allowNaNBind, snapshotDb, sql } from "../../test/db";
import { ex } from "../../test/factories";
import { assertDbConsistent } from "../../test/invariants";
import { createRandom, type Random } from "../../test/random";
import { advanceClock, at, setTimeZone, ZONES } from "../../test/time";

const DEFAULT_SEEDS = [1, 7, 42, 1234, 99999, 20261030];
const STEPS = 250;
const SEEDS: number[] = process.env.TEST_SEEDS ? process.env.TEST_SEEDS.split(",").map(Number) : DEFAULT_SEEDS;

const NAMES = ["Squat", "Bench", "Row", "Press", "Lunge", "Curl"];

const WEIGHTS = {
  createValid: 6,
  createInvalid: 2,
  modifyClone: 6,
  modifyTitle: 3,
  modifyTips: 3,
  modifyInvalid: 2,
  deletePlan: 5,
  reactivate: 4,
  start: 10,
  updateSet: 14,
  updateSetInvalid: 4,
  setFeedback: 6,
  complete: 8,
  deleteSession: 5,
  deferred: 2,
  clock: 8,
};

function validInput(random: Random): PlanInput {
  const names = Array.from({ length: 1 + random.int(3) }, () => random.pick(NAMES));
  return {
    title: random.pick(["Push", "Pull", "Legs", "  Padded  "]),
    exercises: names.map((name) =>
      ex(name, {
        sets: 1 + random.int(4),
        reps: 1 + random.int(12),
        restSecs: random.int(120),
        tips: random.pick([undefined, null, "", "tip", "other tip"]),
      }),
    ),
  };
}

function invalidInput(random: Random): PlanInput {
  const base = validInput(random);
  const broken = random.pick<(input: PlanInput) => PlanInput>([
    (input) => ({ ...input, title: "  " }),
    (input) => ({ ...input, exercises: [...input.exercises, ex("  ")] }),
    (input) => ({ ...input, exercises: [...input.exercises, ex("Bad", { sets: 0 })] }),
    (input) => ({ ...input, exercises: [...input.exercises, ex("Bad", { reps: 1.5 })] }),
    (input) => ({ ...input, exercises: [...input.exercises, ex("Bad", { restSecs: -1 })] }),
  ]);
  return broken(base);
}

const ids = (query: string) => sql<{ id: number }>(query).map((row) => row.id);

/** An id from the existing rows, or a bogus one now and then. */
function pickId(random: Random, existing: number[]): number {
  if (existing.length === 0 || random.int(8) === 0) return random.pick([0, -1, 9999, NaN]);
  return random.pick(existing);
}

const planId = (random: Random) => pickId(random, ids("SELECT id FROM WorkoutPlan"));
const sessionId = (random: Random) => pickId(random, ids("SELECT id FROM Session"));

/** Prefers the active plans: most plan operations on an archived one are rejections. */
const activePlanId = (random: Random) => pickId(random, ids("SELECT id FROM WorkoutPlan WHERE hidden = 0"));

/** The current exercise list of a plan, as input, so a change to one field is a change to only that. */
function currentInput(id: number, title = "Push"): PlanInput {
  const rows = sql<{ name: string; sets: number; reps: number; rest_secs: number }>(
    `SELECT e.name, we.sets, we.reps, we.rest_secs
     FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id
     WHERE we.workout_id = ? ORDER BY we.position`,
    [Number.isNaN(id) ? -1 : id],
  );
  return {
    title,
    exercises: rows.length
      ? rows.map((row) => ex(row.name, { sets: row.sets, reps: row.reps, restSecs: row.rest_secs }))
      : [ex("Squat")],
  };
}

const OPERATIONS: Record<keyof typeof WEIGHTS, (random: Random) => unknown> = {
  createValid: (random) => createPlan(validInput(random)),
  createInvalid: (random) => createPlan(invalidInput(random)),
  modifyClone: (random) => modifyPlan(activePlanId(random), validInput(random)),
  modifyTitle: (random) => {
    const id = activePlanId(random);
    return modifyPlan(id, currentInput(id, random.pick(["Renamed", "Again"])));
  },
  modifyTips: (random) => {
    const id = activePlanId(random);
    const input = currentInput(id);
    return modifyPlan(id, { ...input, exercises: input.exercises.map((block) => ({ ...block, tips: "changed" })) });
  },
  modifyInvalid: (random) => modifyPlan(planId(random), invalidInput(random)),
  deletePlan: (random) => deletePlan(random.int(4) === 0 ? planId(random) : activePlanId(random)),
  reactivate: (random) => reactivatePlan(planId(random)),
  start: (random) => startSession(random.int(4) === 0 ? planId(random) : activePlanId(random)),
  updateSet: (random) =>
    updateSet(sessionId(random), 1 + random.int(3), 1 + random.int(4), {
      reps: random.int(20),
      weight: random.int(4000) / random.pick([1, 8, 1000, 7]),
    }),
  updateSetInvalid: (random) =>
    updateSet(
      sessionId(random),
      random.pick([0, 1, 1.5, NaN, 99]),
      random.pick([0, 1, 99]),
      random.pick([{ reps: -1 }, { reps: 1.5 }, { weight: -0.5 }, { weight: NaN }, { weight: Infinity }]),
    ),
  setFeedback: (random) =>
    setFeedback(sessionId(random), 1 + random.int(3), random.pick([null, "", "   ", "felt good", "  spaced  "])),
  complete: (random) => completeSession(sessionId(random)),
  deleteSession: (random) => deleteSession(sessionId(random)),
  deferred: (random) => runDeferredHardDelete(planId(random)),
  clock: (random) =>
    advanceClock(random.int(4) === 0 ? -(1 + random.int(120)) * 60_000 : (1 + random.int(5 * 24 * 60)) * 60_000),
};

async function runSequence(seed: number): Promise<void> {
  const random = createRandom(seed);
  const zoneStep = random.int(STEPS);
  const zone = random.pick(ZONES);
  at("2026-01-01T08:00:00.000Z");
  let succeeded = 0;

  try {
    for (let step = 0; step < STEPS; step++) {
      if (step === zoneStep) setTimeZone(zone);
      const operation = random.weighted(WEIGHTS);
      const before = snapshotDb();
      let threw = false;
      try {
        await OPERATIONS[operation](random);
        succeeded++;
      } catch {
        threw = true;
      }
      try {
        if (threw) expect(snapshotDb()).toEqual(before);
        assertDbConsistent();
      } catch (failure) {
        throw new Error(
          `Seed ${seed}, step ${step}, operation ${operation}${threw ? " (rejected)" : ""}: ${(failure as Error).message}`,
        );
      }
    }
  } finally {
    setTimeZone("UTC");
  }
  // A sequence where nearly everything is rejected would prove nothing.
  expect(succeeded).toBeGreaterThan(STEPS / 3);
  expect(STEPS - succeeded).toBeGreaterThan(10);
}

describe("random operation sequences", () => {
  test.each(SEEDS)("SA-03 R-INV-1 R-INV-2 R-INV-3 R-INV-4: seed %d keeps every invariant for 250 operations", async (seed: number) => {
    allowNaNBind();
    await runSequence(seed);
  });
});
