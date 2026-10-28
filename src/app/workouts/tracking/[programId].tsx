import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Vibration, View } from "react-native";

import { showDialog } from "@/components/dialog";
import { ThemedText } from "@/components/themed-text";
import { TrackingExercise, type TrackingExerciseSet } from "@/components/tracking-exercise";
import { Spacing } from "@/constants/theme";
import {
  completeSession,
  getTrackingState,
  sessionInProgress,
  setFeedback,
  sliderRange,
  updateSet,
} from "@/services/tracking";
import type { TrackingSet, TrackingState } from "@/services/types";
import { captureVolumeDown } from "@/modules/volume-key";

/** How often the running timers are re-evaluated. */
const TICK_MS = 250;

/**
 * Vibration pattern looped while a timer rings (Android: wait, buzz, pause,
 * in ms; iOS ignores the buzz length and uses its fixed vibration). Driving
 * the vibration motor is much stronger than a haptic tap.
 */
const ALARM_PATTERN = [0, 800, 400];

/**
 * `ringing`, `done` and `skipped` are all finished: the set is recorded and
 * the timer can't be started again. `ringing` only lasts until the alarm is
 * stopped, then it is `done`.
 */
type TimerState =
  | { status: "idle" }
  | { status: "running"; endsAt: number }
  | { status: "ringing" }
  | { status: "done" }
  | { status: "skipped" };

/** Per exercise, one timer per set, the last included (`timers[e][i]` follows set `i`). */
type Timers = TimerState[][];

/**
 * Loaded screen data. `seeds[e][i]` is the slider centre of set `i`: the
 * history seed (0 without history), or a weight typed outside the slider's
 * range, possibly cascaded from a set above. `feedback[e]` is the field's
 * local text.
 */
interface Loaded {
  sessionId: number;
  /** Key into `timerCache` for this session. */
  timerKey: string;
  state: TrackingState;
  seeds: number[][];
  feedback: string[];
}

/**
 * Timer state outlives the screen: leaving for home and resuming keeps the
 * countdowns. It has no DB column by contract.
 *
 * Keyed by session id *and* start time: session ids are SQLite rowids, which
 * are reused once the newest session is deleted (e.g. discarded from home),
 * so the id alone would hand a discarded session's timers to the next one.
 */
const timerCache = new Map<string, Timers>();

function timerKeyFor(session: { id: number; startedAt: string }): string {
  return `${session.id}@${session.startedAt}`;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function idleTimers(state: TrackingState): Timers {
  return state.exercises.map((ex) =>
    ex.sets.map((): TimerState => ({ status: "idle" })),
  );
}

function isFinished(t: TimerState): boolean {
  return t.status === "ringing" || t.status === "done" || t.status === "skipped";
}

/** Whether `timers` has the given status anywhere. */
function anyTimer(timers: Timers, status: TimerState["status"]): boolean {
  return timers.some((row) => row.some((t) => t.status === status));
}

/**
 * Whether timer `i` of exercise `e` may be started or skipped. Timers run
 * strictly in screen order across the whole plan: it must be idle, no timer
 * may be running or ringing, and every timer above it on the screen (all
 * timers of earlier exercises, then the earlier timers of the same exercise)
 * must be done or skipped.
 */
function canActOn(timers: Timers, e: number, i: number): boolean {
  if (timers[e]?.[i]?.status !== "idle") return false;
  if (anyTimer(timers, "running") || anyTimer(timers, "ringing")) return false;
  const over = (t: TimerState) => t.status === "done" || t.status === "skipped";
  return timers.slice(0, e).every((row) => row.every(over)) && timers[e].slice(0, i).every(over);
}

/** `timers` with timer `i` of exercise `e` replaced by `next`. */
function withTimer(timers: Timers, e: number, i: number, next: TimerState): Timers {
  return timers.map((r, ei) => (ei !== e ? r : r.map((t, ti) => (ti === i ? next : t))));
}

/** `timers` with every ringing timer set to done (the alarm has ended). */
function silenced(timers: Timers): Timers {
  return timers.map((row) => row.map((t): TimerState => (t.status === "ringing" ? { status: "done" } : t)));
}

/** Whether a cached entry still has the shape of the plan's sets. */
function timersFit(timers: Timers, state: TrackingState): boolean {
  return (
    timers.length === state.exercises.length &&
    timers.every((row, e) => row.length === state.exercises[e].sets.length)
  );
}

/** Whether `weight` lies outside the slider range around `seed`. */
function outsideRange(seed: number, weight: number): boolean {
  const range = sliderRange(seed);
  return weight < range.min || weight > range.max;
}

/**
 * The slider centre a set starts with: the history seed (0 without history),
 * unless the session holds a weight outside its range (typed earlier), which
 * then re-centres it, as it did when typed.
 */
function initialSeed(set: TrackingSet): number {
  const seed = set.seed ?? 0;
  return outsideRange(seed, set.weight) ? set.weight : seed;
}

/**
 * Tracking screen for the in-progress session of the routed plan. The screen
 * never starts a session (home does); without one for this plan it shows a
 * message.
 *
 * Every edit updates local state first and writes through the service; a
 * failed write alerts and refetches. A set is recorded with its displayed
 * reps and weight when its rest timer reaches zero or is skipped; every set,
 * the last of each exercise included, has a timer. A timer that reaches zero
 * rings (a looping vibration) until Stop, volume-down (Android), the app
 * leaving the foreground, or the screen losing focus.
 */
export default function TrackingScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  const planId = Number(programId);
  // undefined until the first load; null when no session for this plan.
  const [loaded, setLoadedState] = useState<Loaded | null | undefined>(undefined);
  const [timers, setTimersState] = useState<Timers>([]);
  const [now, setNow] = useState(() => Date.now());

  // Mirrors of the state for callbacks that run outside a render (the tick
  // interval, focus). Always written together with the state.
  const loadedRef = useRef<Loaded | null | undefined>(undefined);
  const timersRef = useRef<Timers>([]);

  const setLoaded = useCallback((next: Loaded | null) => {
    loadedRef.current = next;
    setLoadedState(next);
  }, []);

  const setTimers = useCallback((next: Timers) => {
    timersRef.current = next;
    const current = loadedRef.current;
    if (current) timerCache.set(current.timerKey, next);
    setTimersState(next);
  }, []);

  /** Record set `i` of exercise `e` with its displayed reps and weight. */
  const recordSet = useCallback((data: Loaded, e: number, i: number) => {
    const set = data.state.exercises[e].sets[i];
    updateSet(data.sessionId, e + 1, set.setIdx, { reps: set.reps, weight: set.weight });
  }, []);

  /**
   * Finish every running timer whose end has passed and record its set. On a
   * live tick (`silent` false) it starts ringing; timers that expired while
   * the screen was away go straight to done, without ringing. Returns true
   * when recording a set failed (the caller refetches).
   */
  const finishExpired = useCallback(
    (silent: boolean): boolean => {
      const data = loadedRef.current;
      if (!data) return false;
      const at = Date.now();
      const expired: [number, number][] = [];
      const next = timersRef.current.map((row, e) =>
        row.map((t, i): TimerState => {
          if (t.status === "running" && t.endsAt <= at) {
            expired.push([e, i]);
            return { status: silent ? "done" : "ringing" };
          }
          return t;
        }),
      );
      if (expired.length === 0) return false;
      setTimers(next);
      try {
        for (const [e, i] of expired) recordSet(data, e, i);
      } catch (err) {
        showDialog("Could not save set", errorMessage(err));
        return true;
      }
      return false;
    },
    [recordSet, setTimers],
  );

  /** End the alarm: every ringing timer becomes done. */
  const stopRinging = useCallback(() => {
    if (anyTimer(timersRef.current, "ringing")) setTimers(silenced(timersRef.current));
  }, [setTimers]);

  const load = useCallback(() => {
    try {
      const session = sessionInProgress();
      const state = session && session.planId === planId ? getTrackingState(planId) : null;
      if (!session || !state) {
        setLoaded(null);
        timersRef.current = [];
        setTimersState([]);
        return;
      }
      const timerKey = timerKeyFor(session);
      // Only one session is ever in progress: drop the timers of any other
      // (completed or discarded) session.
      for (const key of timerCache.keys()) if (key !== timerKey) timerCache.delete(key);
      setLoaded({
        sessionId: session.id,
        timerKey,
        state,
        seeds: state.exercises.map((ex) => ex.sets.map(initialSeed)),
        feedback: state.exercises.map((ex) => ex.feedback ?? ""),
      });
      const cached = timerCache.get(timerKey);
      // A timer still ringing in the cache ended its alarm when the screen
      // was left.
      setTimers(cached && timersFit(cached, state) ? silenced(cached) : idleTimers(state));
      setNow(Date.now());
      // A write failure inside reloads would loop; the alert is enough here.
      finishExpired(true);
    } catch (err) {
      showDialog("Could not load workout", errorMessage(err));
    }
  }, [planId, setLoaded, setTimers, finishExpired]);

  // Load on focus; leaving the screen (blur or unmount) ends the alarm.
  useFocusEffect(
    useCallback(() => {
      load();
      return stopRinging;
    }, [load, stopRinging]),
  );

  // The app leaving the foreground (e.g. the power button turning the
  // screen off) ends the alarm.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") stopRinging();
    });
    return () => sub.remove();
  }, [stopRinging]);

  /** Alert on a failed write and refetch, so local state matches the DB. */
  const handleWriteError = useCallback(
    (title: string, err: unknown) => {
      showDialog(title, errorMessage(err));
      load();
    },
    [load],
  );

  // One interval while any timer runs.
  const anyRunning = anyTimer(timers, "running");
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (finishExpired(false)) load();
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
      const next: Loaded = {
        ...data,
        state: {
          ...data.state,
          exercises: data.state.exercises.map((ex, ei) =>
            ei !== e
              ? ex
              : { ...ex, sets: ex.sets.map((s, si) => (si === i ? { ...s, ...patch } : s)) },
          ),
        },
      };
      setLoaded(next);
      return next;
    },
    [setLoaded],
  );

  const handleRepsChange = useCallback(
    (e: number, i: number, reps: number) => {
      const data = patchSet(e, i, { reps });
      if (!data) return;
      try {
        updateSet(data.sessionId, e + 1, data.state.exercises[e].sets[i].setIdx, { reps });
      } catch (err) {
        handleWriteError("Could not save reps", err);
      }
    },
    [patchSet, handleWriteError],
  );

  const handleWeightChange = useCallback(
    (e: number, i: number, weight: number) => {
      const data = loadedRef.current;
      if (!data) return;
      const sets = data.state.exercises[e].sets;
      // A weight outside the slider's range re-centres it. On a set without
      // history the value and the centre cascade to every set without history
      // below it; sets with history neither start nor receive a cascade.
      const centre = outsideRange(data.seeds[e][i], weight) ? weight : data.seeds[e][i];
      const cascades = !sets[i].hasHistory;
      const touched = (j: number) => j === i || (cascades && j > i && !sets[j].hasHistory);
      const next: Loaded = {
        ...data,
        state: {
          ...data.state,
          exercises: data.state.exercises.map((ex, ei) =>
            ei !== e
              ? ex
              : {
                  ...ex,
                  sets: sets.map((s, j) => (touched(j) ? { ...s, weight } : s)),
                },
          ),
        },
        seeds: data.seeds.map((row, ei) =>
          ei !== e ? row : row.map((sd, j) => (touched(j) ? centre : sd)),
        ),
      };
      setLoaded(next);
      try {
        next.state.exercises[e].sets.forEach((s, j) => {
          if (j === i || (touched(j) && s.weight !== sets[j].weight)) {
            updateSet(data.sessionId, e + 1, s.setIdx, { weight });
          }
        });
      } catch (err) {
        handleWriteError("Could not save weight", err);
      }
    },
    [setLoaded, handleWriteError],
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

  /** Skip a timer: its set is completed without the timer running. */
  const handleTimerSkip = useCallback(
    (e: number, i: number) => {
      if (!canActOn(timersRef.current, e, i)) return;
      const data = loadedRef.current;
      if (!data) return;
      setTimers(withTimer(timersRef.current, e, i, { status: "skipped" }));
      try {
        recordSet(data, e, i);
      } catch (err) {
        handleWriteError("Could not save set", err);
      }
    },
    [setTimers, recordSet, handleWriteError],
  );

  const setFeedbackText = useCallback(
    (e: number, text: string) => {
      const data = loadedRef.current;
      if (!data) return;
      setLoaded({ ...data, feedback: data.feedback.map((f, ei) => (ei === e ? text : f)) });
    },
    [setLoaded],
  );

  const commitFeedback = useCallback(
    (e: number) => {
      const data = loadedRef.current;
      if (!data) return;
      try {
        setFeedback(data.sessionId, e + 1, data.feedback[e]);
      } catch (err) {
        handleWriteError("Could not save feedback", err);
      }
    },
    [handleWriteError],
  );

  const clearFeedback = useCallback(
    (e: number) => {
      setFeedbackText(e, "");
      const data = loadedRef.current;
      if (!data) return;
      try {
        setFeedback(data.sessionId, e + 1, null);
      } catch (err) {
        handleWriteError("Could not save feedback", err);
      }
    },
    [setFeedbackText, handleWriteError],
  );

  const finish = useCallback(() => {
    const data = loadedRef.current;
    if (!data) return;
    try {
      // Feedback is otherwise written when editing ends, which may not happen
      // when Complete is tapped with the keyboard still open.
      data.feedback.forEach((text, e) => setFeedback(data.sessionId, e + 1, text));
      // Sets are completed by their timers; completing the session records
      // nothing more, so sets whose timer never finished keep only the edits
      // the user made.
      completeSession(data.sessionId);
      // End the alarm before dropping the cache, so leaving the screen has
      // nothing left to write back.
      stopRinging();
      timerCache.delete(data.timerKey);
      router.back();
    } catch (err) {
      handleWriteError("Could not complete workout", err);
    }
  }, [handleWriteError, stopRinging]);

  const handleComplete = useCallback(() => {
    const data = loadedRef.current;
    if (!data) return;
    const pendingTimers = timersRef.current.flat().filter((t) => !isFinished(t)).length;
    if (pendingTimers === 0) {
      finish();
      return;
    }
    showDialog(
      "Complete workout?",
      `${pendingTimers} rest ${pendingTimers === 1 ? "timer hasn't" : "timers haven't"} finished.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Complete", onPress: finish },
      ],
    );
  }, [finish]);

  if (loaded === undefined) return null;

  if (loaded === null) {
    return (
      <View style={styles.message}>
        <ThemedText themeColor="textSecondary">No session in progress for this plan</ThemedText>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <ThemedText type="title">{loaded.state.plan.title}</ThemedText>

      {loaded.state.exercises.map((ex, e) => {
        const row = timers[e] ?? [];
        const sets: TrackingExerciseSet[] = ex.sets.map((set, i) => {
          const timer = row[i];
          return {
            setIdx: set.setIdx,
            reps: set.reps,
            weight: set.weight,
            range: sliderRange(loaded.seeds[e][i]),
            timer: timer && {
              totalSecs: set.restSecs,
              status: timer.status,
              remainingMs: timer.status === "running" ? Math.max(0, timer.endsAt - now) : 0,
              canStart: canActOn(timers, e, i),
              canSkip: canActOn(timers, e, i),
            },
          };
        });
        return (
          <TrackingExercise
            key={e}
            name={ex.name}
            tips={ex.tips}
            sets={sets}
            feedback={loaded.feedback[e]}
            onRepsChange={(i, reps) => handleRepsChange(e, i, reps)}
            onWeightChange={(i, weight) => handleWeightChange(e, i, weight)}
            onTimerStart={(i) => handleTimerStart(e, i)}
            onTimerSkip={(i) => handleTimerSkip(e, i)}
            onTimerStop={stopRinging}
            onFeedbackChange={(text) => setFeedbackText(e, text)}
            onFeedbackCommit={() => commitFeedback(e)}
            onFeedbackClear={() => clearFeedback(e)}
          />
        );
      })}

      <Pressable
        accessibilityLabel="Complete workout"
        onPress={handleComplete}
        style={({ pressed }) => [styles.completeButton, pressed && { opacity: 0.8 }]}
      >
        <ThemedText style={styles.completeLabel}>Complete workout</ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  completeButton: {
    borderRadius: 12,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: "#3c87f7",
    alignItems: "center",
  },
  completeLabel: {
    color: "#fff",
    fontWeight: "600",
  },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.three,
  },
});
