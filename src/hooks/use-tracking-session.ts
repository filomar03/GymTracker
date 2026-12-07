import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Vibration } from "react-native";

import { attempt, showDialog } from "@/components/dialog";
import {
  completeSession,
  getTrackingState,
  recordSet as storeSet,
  sessionInProgress,
  setFeedback,
  unrecordSet,
} from "@/services/tracking";
import type { TrackingSet, TrackingState } from "@/services/types";
import { useFocusLoad } from "@/hooks/use-focus-load";
import { captureVolumeDown } from "@/modules/volume-key";
import { updateAt } from "@/utils/array";
import { firstUnfinished, focusTarget } from "@/utils/tracking-scroll";
import {
  anyTimer,
  canActOn,
  canUndoAt,
  exerciseDone,
  expireTimers,
  firstOpenSet,
  inFinalWindow,
  initialSeed,
  isCompleted,
  silenced,
  timerCache,
  timerKeyFor,
  timersFit,
  weightChange,
  withSets,
  withTimer,
  type Loaded,
  type TimerState,
  type Timers,
} from "@/utils/tracking-timers";

/**
 * An exercise the screen should bring into view (R-TRK-16). `seq` grows with
 * every request, so asking for the same exercise again still triggers.
 */
export interface FocusRequest {
  exercise: number;
  seq: number;
}

/** How often the running timers are re-evaluated. */
const TICK_MS = 250;

/**
 * How long a stopped alarm's slide waits for its card to report the end of
 * the hourglass's wind-down (at most a half turn, 1100 ms) before running anyway.
 */
export const SETTLE_TIMEOUT_MS = 1100 + 200;

/** Key of timer `i` of exercise `e`, for the deferred slides. */
const slotKey = (e: number, i: number) => `${e}:${i}`;

/**
 * Vibration pattern looped while a timer rings (Android: wait, buzz, pause,
 * in ms; iOS ignores the buzz length and uses its fixed vibration). Driving
 * the vibration motor is much stronger than a haptic tap.
 */
const ALARM_PATTERN = [0, 800, 400];

/** Store set `i` of exercise `e` with its displayed reps and weight. */
function recordSet(data: Loaded, e: number, i: number) {
  const set = data.state.exercises[e].sets[i];
  storeSet(data.sessionId, e + 1, set.setIdx, set.reps, set.weight);
}

/** Reps and weight shown for each set, per exercise, as the screen last held them. */
type ShownValues = { reps: number; weight: number }[][];

/**
 * The values on screen outlive it like the timers do (keyed alike): a set
 * whose timer is running when the user leaves is stored, once its timer ends,
 * with what it showed. On return only those sets get their values back; any
 * other unstored set shows its seed again (edits are kept on screen only).
 */
const shownValuesCache = new Map<string, ShownValues>();

function shownValuesOf(state: TrackingState): ShownValues {
  return state.exercises.map((exercise) => exercise.sets.map(({ reps, weight }) => ({ reps, weight })));
}

/** `state` with the cached values put back on the unstored sets whose timer is running. */
function withRunningValues(state: TrackingState, timers: Timers, cached: ShownValues | undefined): TrackingState {
  if (!cached) return state;
  return {
    ...state,
    exercises: state.exercises.map((exercise, e) => ({
      ...exercise,
      sets: exercise.sets.map((set, i) => {
        const values = cached[e]?.[i];
        return !set.stored && timers[e]?.[i]?.status === "running" && values ? { ...set, ...values } : set;
      }),
    })),
  };
}

/** Done or skipped: what a timer becomes when its set is over (a ringing one is not, yet). */
function isOver(t: TimerState | undefined): boolean {
  return t?.status === "done" || t?.status === "skipped";
}

/**
 * The timers a session opens with, from the database: a stored set's timer
 * is finished (as cached, else done), the others idle, or still running when
 * the cache has them running (a countdown survives leaving the screen). A
 * ringing timer in the cache ended its alarm when the screen was left.
 */
function timersFromState(state: TrackingState, cached: Timers | undefined): Timers {
  const fits = cached !== undefined && timersFit(cached, state);
  return state.exercises.map((exercise, e) =>
    exercise.sets.map((set, i): TimerState => {
      const t = fits ? silenced(cached)[e][i] : undefined;
      if (set.stored) return isOver(t) ? t! : { status: "done" };
      return t?.status === "running" ? t : { status: "idle" };
    }),
  );
}

/**
 * State and handlers of the tracking screen for the in-progress session of
 * plan `planId`. `loaded` is undefined until the first load and null when no
 * session for this plan is in progress.
 *
 * A set is stored, with its displayed reps and weight, only when its rest
 * timer reaches zero or is skipped (every set, the last of each exercise
 * included, has a timer); until then reps and weight edits stay on screen.
 * Progress comes from the database: a stored set is completed and read-only,
 * and each exercise shows one set (`shownSets`), opened on its first open set
 * and moved on when the shown set's timer is skipped or done. A failed write
 * alerts and refetches. A timer that reaches zero rings (a looping vibration)
 * until Stop, volume-down (Android), the app leaving the foreground, or the
 * screen losing focus; a stopped alarm's card moves on once its hourglass has
 * wound down. In its last 10 s a running timer can be ended early, as done.
 */
export function useTrackingSession(planId: number) {
  // undefined until the first load; null when no session for this plan.
  const [loaded, setLoadedState] = useState<Loaded | null | undefined>(undefined);
  const [timers, setTimersState] = useState<Timers>([]);
  // Per exercise, the index of the set shown.
  const [shownSets, setShownSetsState] = useState<number[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  /** Ask the screen to bring exercise `exercise` into view. */
  const requestFocus = useCallback((exercise: number) => {
    setFocusRequest((last) => ({ exercise, seq: (last?.seq ?? 0) + 1 }));
  }, []);

  // Mirrors of the state for callbacks that run outside a render (the tick
  // interval, focus). Always written together with the state.
  const loadedRef = useRef<Loaded | null | undefined>(undefined);
  const timersRef = useRef<Timers>([]);
  // Per exercise, whether every timer was consumed at the last check, so the
  // feedback is committed once, when it turns view-only (R-TRK-13).
  const doneRef = useRef<boolean[]>([]);
  const shownSetsRef = useRef<number[]>([]);

  const setShownSets = useCallback((next: number[]) => {
    shownSetsRef.current = next;
    setShownSetsState(next);
  }, []);

  const setLoaded = useCallback((next: Loaded | null) => {
    loadedRef.current = next;
    if (next) shownValuesCache.set(next.timerKey, shownValuesOf(next.state));
    setLoadedState(next);
  }, []);

  const setTimers = useCallback((next: Timers) => {
    timersRef.current = next;
    const current = loadedRef.current;
    if (current) timerCache.set(current.timerKey, next);
    setTimersState(next);
  }, []);

  /**
   * Move each exercise of `finished` (a timer `[e, j]` that just became skipped
   * or done) to the set after it (its last set at most), whichever set it was
   * showing (R-TRK-15), and ask for the exercise to work on to be brought into
   * view; when that is another exercise, it opens on its first open set
   * (R-TRK-16).
   */
  const slide = useCallback(
    (timers: Timers, finished: [number, number][]) => {
      const shown = shownSetsRef.current;
      let focus: number | null = null;
      let from: number | null = null;
      const moved = [...shown];
      for (const [e, j] of finished) {
        if (e >= moved.length) continue;
        // At the moment the card slides, bring the exercise to work on into view.
        if (focus === null) {
          focus = focusTarget(timers, e, j);
          from = e;
        }
        moved[e] = Math.min(j + 1, (timers[e]?.length ?? 1) - 1);
      }
      // Moving on to another exercise opens it on its first open set (R-TRK-16).
      if (focus !== null && focus !== from) moved[focus] = firstOpenSet(timers[focus]);
      if (moved.some((i, e) => i !== shown[e])) setShownSets(moved);
      if (focus !== null) requestFocus(focus);
    },
    [setShownSets, requestFocus],
  );

  // Slides waiting for a stopped alarm's hourglass to wind down, by slot key,
  // each with its fallback timeout.
  const pendingSlidesRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dropPendingSlides = useCallback(() => {
    for (const id of pendingSlidesRef.current.values()) clearTimeout(id);
    pendingSlidesRef.current.clear();
  }, []);

  /**
   * Run the slide deferred for timer `i` of exercise `e`, once: its card's
   * hourglass wound down, or the fallback timeout ran out.
   */
  const handleTimerSettled = useCallback(
    (e: number, i: number) => {
      const key = slotKey(e, i);
      const id = pendingSlidesRef.current.get(key);
      if (id === undefined) return;
      clearTimeout(id);
      pendingSlidesRef.current.delete(key);
      slide(timersRef.current, [[e, i]]);
    },
    [slide],
  );

  /**
   * Apply a timer change and slide each exercise with a timer that just became
   * skipped or done. Timers in `defer` (stopped alarms) slide later, through
   * {@link handleTimerSettled}.
   */
  const advanceTimers = useCallback(
    (next: Timers, defer: [number, number][] = []) => {
      const before = timersRef.current;
      setTimers(next);
      const deferred = new Set(defer.map(([e, i]) => slotKey(e, i)));
      const finished: [number, number][] = [];
      next.forEach((row, e) => {
        const j = row.findIndex((t, k) => !isOver(before[e]?.[k]) && isOver(t) && !deferred.has(slotKey(e, k)));
        if (j !== -1) finished.push([e, j]);
      });
      slide(next, finished);
      for (const [e, i] of defer) {
        const key = slotKey(e, i);
        if (pendingSlidesRef.current.has(key)) continue;
        pendingSlidesRef.current.set(
          key,
          setTimeout(() => handleTimerSettled(e, i), SETTLE_TIMEOUT_MS),
        );
      }
    },
    [setTimers, slide, handleTimerSettled],
  );

  /** Mark set `i` of exercise `e` stored in the local state, once its write succeeded. */
  const markStored = useCallback((data: Loaded, e: number, i: number): Loaded => {
    const next = withSets(data, e, (sets) => updateAt(sets, i, (s) => ({ ...s, stored: true })));
    loadedRef.current = next;
    setLoadedState(next);
    return next;
  }, []);

  /**
   * Finish every running timer whose end has passed and record its set. On a
   * live tick (`silent` false) it starts ringing, its block shows it and its
   * exercise is brought into view; timers that expired while
   * the screen was away go straight to done, without ringing. Returns true
   * when recording a set failed (the caller refetches).
   */
  const finishExpired = useCallback(
    (silent: boolean): boolean => {
      const data = loadedRef.current;
      if (!data) return false;
      const { next, expired } = expireTimers(timersRef.current, Date.now(), silent);
      if (expired.length === 0) return false;
      advanceTimers(next);
      if (!silent) {
        // A ringing set is shown, with its Stop button, and its exercise
        // brought into view (R-TRK-15, R-TRK-16); it moves on once stopped.
        setShownSets(shownSetsRef.current.map((i, e) => expired.find(([x]) => x === e)?.[1] ?? i));
        requestFocus(expired[0][0]);
      }
      return !attempt("Could not save set", () => {
        let current = data;
        for (const [e, i] of expired) {
          recordSet(current, e, i);
          current = markStored(current, e, i);
        }
      });
    },
    [advanceTimers, markStored, setShownSets, requestFocus],
  );

  /**
   * End the alarm: every ringing timer becomes done at once (the vibration
   * stops). Its card slides on once its hourglass has wound down (R-TRK-11),
   * unless `wait` is false (leaving the screen: on return it opens on the
   * first open set anyway).
   */
  const endAlarm = useCallback(
    (wait: boolean) => {
      const timers = timersRef.current;
      if (!anyTimer(timers, "ringing")) return;
      const ringing = timers.flatMap((row, e) =>
        row.flatMap((t, i): [number, number][] => (t.status === "ringing" ? [[e, i]] : [])),
      );
      advanceTimers(silenced(timers), wait ? ringing : []);
    },
    [advanceTimers],
  );

  /** Stop, volume-down, the app leaving the foreground: the alarm ends and winds down. */
  const stopRinging = useCallback(() => endAlarm(true), [endAlarm]);

  /** Leaving the screen ends the alarm, with no slide to wait for. */
  const leave = useCallback(() => {
    endAlarm(false);
    dropPendingSlides();
  }, [endAlarm, dropPendingSlides]);

  const load = useCallback(() => {
    attempt("Could not load workout", () => {
      const session = sessionInProgress();
      const stored = session && session.planId === planId ? getTrackingState(planId) : null;
      if (!session || !stored) {
        setLoaded(null);
        setTimers([]);
        setShownSets([]);
        return;
      }
      dropPendingSlides();
      const timerKey = timerKeyFor(session);
      // Only one session is ever in progress: drop the timers of any other
      // (completed or discarded) session.
      for (const key of timerCache.keys()) if (key !== timerKey) timerCache.delete(key);
      for (const key of shownValuesCache.keys()) if (key !== timerKey) shownValuesCache.delete(key);
      const opened = timersFromState(stored, timerCache.get(timerKey));
      const state = withRunningValues(stored, opened, shownValuesCache.get(timerKey));
      setLoaded({
        sessionId: session.id,
        startedAt: session.startedAt,
        timerKey,
        state,
        seeds: state.exercises.map((ex) => ex.sets.map((set) => initialSeed(set, ex.sliderStep))),
        feedback: state.exercises.map((ex) => ex.feedback ?? ""),
        cascaded: state.exercises.map(() => false),
      });
      // Exercises already done on opening were committed back then.
      doneRef.current = opened.map(exerciseDone);
      setTimers(opened);
      setShownSets(opened.map(firstOpenSet));
      setNow(Date.now());
      // Opening or returning: show the first exercise left to work on.
      const unfinished = firstUnfinished(opened);
      if (unfinished !== null) requestFocus(unfinished);
      // A write failure inside reloads would loop; the alert is enough here.
      finishExpired(true);
    });
  }, [planId, setLoaded, setTimers, setShownSets, finishExpired, requestFocus, dropPendingSlides]);

  // Load before the first frame (the screen slides in filled) and on every
  // return; leaving the screen (blur or unmount) ends the alarm.
  useFocusLoad(load, leave);

  // The app leaving the foreground (e.g. the power button turning the
  // screen off) ends the alarm. Coming back, timers that ran out meanwhile
  // finish as done without ringing, before any live tick can ring them.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") stopRinging();
      else if (finishExpired(true)) load();
    });
    return () => sub.remove();
  }, [stopRinging, finishExpired, load]);

  /** Run a write; if it fails, alert and refetch, so local state matches the DB. */
  const write = useCallback(
    (title: string, action: () => void) => {
      if (!attempt(title, action)) load();
    },
    [load],
  );

  // One interval while any timer runs.
  const anyRunning = anyTimer(timers, "running");
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => {
      setNow(Date.now());
      // A tick while the app is in the background (timers may keep running
      // there) finishes a timer without ringing, as for one that ended away.
      if (finishExpired(AppState.currentState !== "active")) load();
    }, TICK_MS);
    return () => clearInterval(id);
  }, [anyRunning, finishExpired, load]);

  // The alarm: while a timer rings, the phone vibrates in a loop until
  // ringing ends. No automatic cut-off.
  const anyRinging = anyTimer(timers, "ringing");
  useEffect(() => {
    if (!anyRinging) return;
    Vibration.vibrate(ALARM_PATTERN, true);
    return () => Vibration.cancel();
  }, [anyRinging]);

  // While ringing, volume-down stops the alarm instead of changing the
  // volume (Android; a no-op elsewhere).
  useEffect(() => {
    if (!anyRinging) return;
    return captureVolumeDown(stopRinging);
  }, [anyRinging, stopRinging]);

  /** Apply `patch` to set `i` of exercise `e` locally; returns the new data. */
  const patchSet = useCallback(
    (e: number, i: number, patch: Partial<TrackingSet>): Loaded | null => {
      const data = loadedRef.current;
      if (!data) return null;
      const next = withSets(data, e, (sets) => updateAt(sets, i, (s) => ({ ...s, ...patch })));
      setLoaded(next);
      return next;
    },
    [setLoaded],
  );

  /** Whether set `i` of exercise `e` is completed, hence read-only. */
  const isLocked = (e: number, i: number) => {
    const t = timersRef.current[e]?.[i];
    return t !== undefined && isCompleted(t);
  };

  // Reps and weight edits stay on screen until the set's timer is consumed.
  const handleRepsChange = useCallback(
    (e: number, i: number, reps: number) => {
      if (isLocked(e, i)) return;
      patchSet(e, i, { reps });
    },
    [patchSet],
  );

  const handleWeightChange = useCallback(
    (e: number, i: number, weight: number) => {
      const data = loadedRef.current;
      if (!data || isLocked(e, i)) return;
      setLoaded(weightChange(data, e, i, weight).next);
    },
    [setLoaded],
  );

  /** An arrow was pressed: show set `i` of exercise `e`. */
  const showSet = useCallback(
    (e: number, i: number) => setShownSets(updateAt(shownSetsRef.current, e, () => i)),
    [setShownSets],
  );

  const handleTimerStart = useCallback(
    (e: number, i: number) => {
      if (!canActOn(timersRef.current, e, i)) return;
      const data = loadedRef.current;
      if (!data) return;
      const totalMs = data.state.exercises[e].sets[i].restSecs * 1000;
      const at = Date.now();
      setNow(at);
      setTimers(withTimer(timersRef.current, e, i, { status: "running", endsAt: at + totalMs }));
    },
    [setTimers],
  );

  /** Skip timer `i` of exercise `e`, storing its set as `data` shows it. */
  const skipWith = useCallback(
    (data: Loaded, e: number, i: number) => {
      advanceTimers(withTimer(timersRef.current, e, i, { status: "skipped" }));
      write("Could not save set", () => {
        recordSet(data, e, i);
        markStored(data, e, i);
      });
    },
    [advanceTimers, markStored, write],
  );

  /** Skip a timer: its set is completed without the timer running. */
  const handleTimerSkip = useCallback(
    (e: number, i: number) => {
      if (!canActOn(timersRef.current, e, i)) return;
      const data = loadedRef.current;
      if (data) skipWith(data, e, i);
    },
    [skipWith],
  );

  /**
   * Skip held: the set's shown reps become 0, then it is skipped as by a tap,
   * so it is stored with 0 reps and the weight it shows. The Skip control
   * pulses when the hold is recognised and calls this when the finger lifts.
   */
  const handleTimerSkipZero = useCallback(
    (e: number, i: number) => {
      if (!canActOn(timersRef.current, e, i)) return;
      const data = patchSet(e, i, { reps: 0 });
      if (!data) return;
      skipWith(data, e, i);
    },
    [patchSet, skipWith],
  );

  /**
   * End a running timer in its final countdown (its badge tapped): it becomes
   * done without ringing, its set is recorded with the values it shows, and
   * the card moves on at once, as for a timer that ended while away.
   */
  const handleTimerEndEarly = useCallback(
    (e: number, i: number) => {
      // The badge's window comes from the last tick: check it against now.
      if (!inFinalWindow(timersRef.current[e]?.[i], Date.now())) return;
      const data = loadedRef.current;
      if (!data) return;
      advanceTimers(withTimer(timersRef.current, e, i, { status: "done" }));
      write("Could not save set", () => {
        recordSet(data, e, i);
        markStored(data, e, i);
      });
    },
    [advanceTimers, markStored, write],
  );

  /**
   * Reset a running timer to idle (its badge held, called when the finger
   * lifts): nothing is written, the set stays open with the values it shows,
   * and the block does not move.
   */
  const handleTimerReset = useCallback(
    (e: number, i: number) => {
      if (timersRef.current[e]?.[i]?.status !== "running") return;
      setTimers(withTimer(timersRef.current, e, i, { status: "idle" }));
    },
    [setTimers],
  );

  /**
   * Un-record set `i` of exercise `e` (its finished badge held), when it is
   * the exercise's last stored set and nothing runs after it: its row is
   * deleted, then its timer is idle again and the set open, showing the values
   * it was stored with. The card stays on it. The badge pulses when the hold
   * is recognised and calls this when the finger lifts; a failed write
   * alerts and reloads.
   */
  const handleTimerUndo = useCallback(
    (e: number, i: number) => {
      const data = loadedRef.current;
      if (!data || !canUndoAt(timersRef.current, data.state, e, i)) return;
      const setIdx = data.state.exercises[e].sets[i].setIdx;
      if (!attempt("Could not remove set", () => unrecordSet(data.sessionId, e + 1, setIdx))) {
        load();
        return;
      }
      setTimers(withTimer(timersRef.current, e, i, { status: "idle" }));
      setLoaded(withSets(data, e, (sets) => updateAt(sets, i, (s) => ({ ...s, stored: false }))));
    },
    [load, setTimers, setLoaded],
  );

  const setFeedbackText = useCallback(
    (e: number, text: string) => {
      const data = loadedRef.current;
      if (!data) return;
      setLoaded({ ...data, feedback: updateAt(data.feedback, e, () => text) });
    },
    [setLoaded],
  );

  const commitFeedback = useCallback(
    (e: number) => {
      const data = loadedRef.current;
      if (!data) return;
      write("Could not save feedback", () => setFeedback(data.sessionId, e + 1, data.feedback[e]));
    },
    [write],
  );

  // An exercise whose last timer was just consumed locks its feedback: record
  // the text it holds now, as the field may be focused and never end editing.
  useEffect(() => {
    const done = timers.map(exerciseDone);
    const before = doneRef.current;
    doneRef.current = done;
    done.forEach((now, e) => {
      if (now && before[e] === false) commitFeedback(e);
    });
  }, [timers, commitFeedback]);

  const clearFeedback = useCallback(
    (e: number) => {
      setFeedbackText(e, "");
      const data = loadedRef.current;
      if (!data) return;
      write("Could not save feedback", () => setFeedback(data.sessionId, e + 1, null));
    },
    [setFeedbackText, write],
  );

  // Set once the session is completed: the screen is leaving, and a second
  // press of Complete landing before it unmounts must not pop again.
  const finishedRef = useRef(false);
  const finish = useCallback(() => {
    const data = loadedRef.current;
    if (!data || finishedRef.current) return;
    write("Could not complete workout", () => {
      // Feedback is otherwise written when editing ends, which may not happen
      // when Complete is tapped with the keyboard still open.
      data.feedback.forEach((text, e) => setFeedback(data.sessionId, e + 1, text));
      // Sets not stored yet are stored with 0 reps and the weight they show.
      completeSession(
        data.sessionId,
        data.state.exercises.map((exercise) => exercise.sets.map((set) => set.weight)),
      );
      // End the alarm before dropping the cache, so leaving the screen has
      // nothing left to write back.
      leave();
      timerCache.delete(data.timerKey);
      shownValuesCache.delete(data.timerKey);
      finishedRef.current = true;
      router.back();
    });
  }, [write, leave]);

  // Set while the "Complete workout?" confirmation is open, so a second press
  // doesn't queue another one behind it.
  const confirmingRef = useRef(false);
  const handleComplete = useCallback(() => {
    const data = loadedRef.current;
    if (!data || confirmingRef.current) return;
    const unstored = data.state.exercises.flatMap((exercise) => exercise.sets).filter((set) => !set.stored).length;
    if (unstored === 0) {
      finish();
      return;
    }
    confirmingRef.current = true;
    showDialog(
      "Complete workout?",
      `${unstored} ${unstored === 1 ? "set hasn't" : "sets haven't"} been recorded. ${
        unstored === 1 ? "It is" : "They are"
      } saved with 0 reps.`,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => {
            confirmingRef.current = false;
          },
        },
        {
          text: "Complete",
          onPress: () => {
            confirmingRef.current = false;
            finish();
          },
        },
      ],
    );
  }, [finish]);

  return {
    loaded,
    timers,
    shownSets,
    showSet,
    now,
    focusRequest,
    handleRepsChange,
    handleWeightChange,
    handleTimerStart,
    handleTimerSkip,
    handleTimerSkipZero,
    handleTimerReset,
    handleTimerUndo,
    handleTimerEndEarly,
    handleTimerSettled,
    stopRinging,
    setFeedbackText,
    commitFeedback,
    clearFeedback,
    handleComplete,
  };
}
