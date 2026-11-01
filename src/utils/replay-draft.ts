import type { ReplayChanges, SessionReplay } from "@/services/types";
import { parseWeight } from "@/utils/weight";

export interface DraftSet {
  reps: string;
  weight: string;
}

export interface DraftExercise {
  feedback: string;
  sets: DraftSet[];
}

/** One entry per exercise, in plan order. */
export type Draft = DraftExercise[];

export function toDraft(replay: SessionReplay): Draft {
  return replay.exercises.map((ex) => ({
    feedback: ex.feedback ?? "",
    sets: ex.sets.map((set) => ({
      reps: String(set.reps),
      // Unrounded, so an untouched field never reads as a change.
      weight: String(set.weight),
    })),
  }));
}

/** Parses and diffs the draft; returns an error message or the changes. */
export function diff(replay: SessionReplay, draft: Draft): ReplayChanges | string {
  const changes: ReplayChanges = { sets: [], feedback: [] };
  for (let e = 0; e < replay.exercises.length; e++) {
    const ex = replay.exercises[e];
    for (let s = 0; s < ex.sets.length; s++) {
      const set = ex.sets[s];
      const d = draft[e].sets[s];
      const entry: ReplayChanges["sets"][number] = { exercise: e, setIdx: set.setIdx };
      const reps = Number(d.reps.trim());
      if (d.reps.trim() === "" || !Number.isInteger(reps) || reps < 0) {
        return `${ex.name}, set ${set.setIdx}: reps must be a whole number of at least 0.`;
      }
      if (reps !== set.reps) entry.reps = reps;
      const weight = parseWeight(d.weight);
      if (weight === null) {
        return `${ex.name}, set ${set.setIdx}: weight must be a number of at least 0.`;
      }
      if (weight !== set.weight) entry.weight = weight;
      if (entry.reps !== undefined || entry.weight !== undefined) changes.sets.push(entry);
    }
    const text = draft[e].feedback;
    const feedback = text.trim() === "" ? null : text;
    if (feedback !== ex.feedback) changes.feedback.push({ exercise: e, text: feedback });
  }
  return changes;
}
