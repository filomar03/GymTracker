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

export interface Draft {
  /** The stored text until another minute is picked (`pickedInstant`). */
  startedAt: string;
  /** Likewise; null only for the session in progress, whose end cannot be edited. */
  endedAt: string | null;
  /** One entry per exercise, in plan order. */
  exercises: DraftExercise[];
}

export function toDraft(replay: SessionReplay): Draft {
  return {
    startedAt: replay.startedAt,
    endedAt: replay.endedAt,
    exercises: replay.exercises.map((ex) => ({
      feedback: ex.feedback ?? "",
      sets: ex.sets.map((set) => ({
        reps: String(set.reps),
        // Unrounded, so an untouched field never reads as a change.
        weight: String(set.weight),
      })),
    })),
  };
}

/**
 * The draft value for a picked moment. Pickers work to the minute, so picking
 * the minute already stored keeps the stored text, seconds included, and does
 * not read as a change.
 */
export function pickedInstant(stored: string, picked: Date): string {
  const minute = (time: number) => Math.floor(time / 60_000);
  return minute(Date.parse(stored)) === minute(picked.getTime()) ? stored : picked.toISOString();
}

/**
 * Why the draft's dates cannot be saved, or null. Untouched dates are not
 * checked, so a clock moved back never blocks saving a set. The session in
 * progress has no end: only a changed start after now is a problem.
 */
export function dateProblem(replay: SessionReplay, draft: Draft): string | null {
  const untouched = draft.startedAt === replay.startedAt && draft.endedAt === replay.endedAt;
  if (untouched) return null;
  if (draft.endedAt === null) {
    return Date.parse(draft.startedAt) > Date.now() ? "The start cannot be in the future." : null;
  }
  const end = Date.parse(draft.endedAt);
  if (end < Date.parse(draft.startedAt)) return "A session cannot end before it started.";
  if (end > Date.now()) return "The end cannot be in the future.";
  return null;
}

/** Parses and diffs the draft; returns an error message or the changes. */
export function diff(replay: SessionReplay, draft: Draft): ReplayChanges | string {
  const changes: ReplayChanges = { sets: [], feedback: [] };
  for (let e = 0; e < replay.exercises.length; e++) {
    const ex = replay.exercises[e];
    for (let s = 0; s < ex.sets.length; s++) {
      const set = ex.sets[s];
      const d = draft.exercises[e].sets[s];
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
    const text = draft.exercises[e].feedback;
    const feedback = text.trim() === "" ? null : text;
    if (feedback !== ex.feedback) changes.feedback.push({ exercise: e, text: feedback });
  }
  if (draft.startedAt !== replay.startedAt) changes.startedAt = draft.startedAt;
  if (draft.endedAt !== null && draft.endedAt !== replay.endedAt) changes.endedAt = draft.endedAt;
  return changes;
}
