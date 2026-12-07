/**
 * View models returned by the service layer (design.md decision 6, SPEC §5).
 *
 * Screens render these directly: no raw table rows, no further mapping, no
 * domain logic. Dates are ISO-8601 text, as stored.
 *
 * Fields marked "(additive)" are not in design.md's pinned lists but are
 * required by the specified behavior (see each comment); nothing pinned was
 * renamed or removed.
 */

// ---------------------------------------------------------------------------
// WorkoutService
// ---------------------------------------------------------------------------

/**
 * One exercise of a plan. Rendered by the view / edit / tracking screens and
 * also the element type of `PlanInput.exercises`, so an edit screen can send
 * back what it received.
 */
export interface ExerciseBlock {
  name: string;
  tips?: string | null;
  /**
   * Granularity of the exercise's weight slider, in weight units (> 0). It
   * belongs to the shared `Exercise` row, like tips: saving it changes it for
   * every plan using the exercise, and a change of it alone is no new version.
   */
  sliderStep: number;
  sets: number;
  reps: number;
  restSecs: number;
  /**
   * RIR (reps in reserve) target, an integer 0..5. It belongs to this plan
   * version's exercise, like reps: a change of it alone saves a new version.
   */
  rir: number;
}

/**
 * An exercise's settings in one plan version: what makes two sessions of it
 * comparable on the graphs (R-SESS-3's exercise match).
 */
export interface ExerciseSettings {
  sets: number;
  reps: number;
  /** RIR target, an integer 0..5. */
  rir: number;
  restSecs: number;
}

/**
 * Input of `createPlan` / `modifyPlan` (additive: the design pins no input
 * shape). The order of `exercises` is the plan order.
 */
export interface PlanInput {
  title: string;
  exercises: ExerciseBlock[];
}

/** Home-screen card. */
export interface PlanCard {
  id: number;
  title: string;
  /** Median duration of the plan's 10 most recent completed sessions; absent when it has none. */
  estimatedDurationSeconds?: number;
  /**
   * (additive) ISO `started_at` of the plan's most recent completed session,
   * the value that drives MRU order; absent when it has none. A session in
   * progress does not count.
   */
  lastTrackedAt?: string;
  /**
   * The plan chain's colour slot (R-PLAN-COLOR), never a colour: the screen
   * maps it to the palette. 0 for a plan on a corrupt chain, which has no root.
   */
  colorSlot: number;
}

/** View / edit screen content. `exercises` are in position order. */
export interface PlanDetail {
  id: number;
  title: string;
  parent: { id: number; title: string } | null;
  exercises: ExerciseBlock[];
  /** True when this plan is archived (hidden), i.e. it can be reactivated. */
  archived: boolean;
  /** True when the parent exists and is archived (hidden), i.e. it can be reactivated. */
  canReactivateParent: boolean;
  /** True when a later version exists, i.e. reactivating clones instead of un-hiding. */
  hasChild: boolean;
}

// ---------------------------------------------------------------------------
// TrackingService
// ---------------------------------------------------------------------------

/**
 * One set of the tracking screen. The countdown state of the rest timer is
 * screen-side; `restSecs` is the timer *data* (the screen shows a timer after
 * every set, the last included). `isLast` marks the exercise's last set.
 */
export interface TrackingSet {
  /** 1-based set index within the exercise. */
  setIdx: number;
  targetReps: number;
  /** The plan exercise's RIR target, the same for every set of it (display only). */
  targetRir: number;
  /** Current reps: the stored reps once `stored`, else the plan's target. */
  reps: number;
  /**
   * (additive) Current weight: the value stored in the session, else the
   * history seed, else 0. The spec requires each set's weight to be seeded;
   * the pinned list had no field for it.
   */
  weight: number;
  /**
   * Whether the session holds a row for this set (it was performed: its timer
   * was consumed). Stored sets carry their stored reps and weight; the others
   * their target reps and seed.
   */
  stored: boolean;
  /** False => the set's weight cascades to the sets without history below it. */
  hasHistory: boolean;
  /** The history seed (0 included). Present only when `hasHistory`. */
  seed?: number;
  /** Lower slider bound (`sliderRange(seed ?? 0, exercise slider step)`). */
  sliderMin: number;
  /** Upper slider bound (`sliderRange(seed ?? 0, exercise slider step)`). */
  sliderMax: number;
  /**
   * Slider step (`sliderRange(seed ?? 0, exercise slider step)`): the
   * exercise's slider step when seeded, 1 without a seed.
   */
  sliderStep: number;
  restSecs: number;
  isLast: boolean;
}

export interface TrackingExercise {
  name: string;
  tips?: string | null;
  /**
   * The exercise's stored slider step. A set's own `sliderStep` is 1 while it
   * has no seed; this is the step its range takes once a typed weight seeds it.
   */
  sliderStep: number;
  /** The session's feedback; prefilled from the chain's last session when the session starts. */
  feedback: string | null;
  /** In set order. */
  sets: TrackingSet[];
}

/**
 * Tracking screen state. `exercises` are in plan order: the i-th exercise
 * (0-based) is exercise `i + 1` for `updateSet` / `setFeedback`.
 */
export interface TrackingState {
  plan: { id: number; title: string };
  exercises: TrackingExercise[];
}

/** Day-screen card. */
/** A day of the progress calendar with completed sessions (R-PROG-2, R-PLAN-COLOR). */
export interface CalendarDay {
  /** Local day, `YYYY-MM-DD`. */
  date: string;
  /** Completed sessions that started that day (at least 1). */
  sessions: number;
  /** The colour slot of its only session's chain; absent with 2 or more sessions (or a corrupt chain). */
  colorSlot?: number;
}

export interface SessionSummary {
  id: number;
  workoutTitle: string;
  startedAt: string;
  /** Absent only when the stored timestamps are unusable. */
  durationSeconds?: number;
}

export interface SessionReplaySet {
  setIdx: number;
  reps: number;
  /** 0 is a recorded weight. */
  weight: number;
}

export interface SessionReplayExercise {
  /**
   * (additive) Identity of the exercise across the plan chain: input of
   * `getExerciseHistory` for the graph tab. Not in the pinned list.
   */
  exerciseId: number;
  name: string;
  /** (additive) The exercise's settings in the plan version the session was tracked on. */
  settings: ExerciseSettings;
  feedback: string | null;
  /** In set order, exactly as stored. */
  sets: SessionReplaySet[];
}

/**
 * Session-screen replay tab. Exercises are in plan order: the i-th exercise
 * (0-based) is exercise `i + 1` for `updateSet` / `setFeedback`.
 */
export interface SessionReplay {
  /**
   * (additive) The plan version the session belongs to: chain anchor for
   * `getExerciseHistory`, and with `startedAt` how graphs find the opened
   * session among their points. Not in the pinned list.
   */
  planId: number;
  workoutTitle: string;
  /** (additive) The session's start, as stored. */
  startedAt: string;
  /** (additive) The session's end, as stored; null while it is in progress. */
  endedAt: string | null;
  exercises: SessionReplayExercise[];
}

/** What changed in a replay edit; `exercise` is the 0-based index in plan order. */
export interface ReplayChanges {
  sets: { exercise: number; setIdx: number; reps?: number; weight?: number }[];
  feedback: { exercise: number; text: string | null }[];
  /** The new start, as a stored-form instant; absent when unchanged. */
  startedAt?: string;
  /** The new end, as a stored-form instant; absent when unchanged. */
  endedAt?: string;
}

/**
 * One recorded set of an exercise, for the graph tab, with the exercise's
 * settings in the plan version it was recorded on: the graphs compare those
 * with the opened session's (solid line between matching sessions).
 */
export interface ExerciseProgressPoint {
  /** The plan version (chain member) that owns the session. */
  planVersionId: number;
  /** The exercise's settings in that version (of its own plan row, when the plan holds it twice). */
  settings: ExerciseSettings;
  /** `started_at` of the owning session (ISO-8601; its first 10 characters are the day). */
  date: string;
  setIdx: number;
  reps: number;
  weight: number;
}

/** The single in-progress session (startup / card-tap guard). */
export interface InProgressSession {
  id: number;
  planId: number;
  planTitle: string;
  startedAt: string;
}
