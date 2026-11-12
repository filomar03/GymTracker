import { SymbolView } from "expo-symbols";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Accent, Alert, OnAccent, Radius, Size, Spacing, Success, Type } from "@/constants/theme";
import { IconButton } from "@/components/icon-button";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";

/**
 * - idle: not started; Start and Skip offered (each gated by the screen).
 * - running: counting down.
 * - ringing: reached zero, the alarm repeats until stopped.
 * - done: reached zero and the alarm ended.
 * - skipped: skipped without running.
 */
export type RestTimerStatus = "idle" | "running" | "ringing" | "done" | "skipped";

export interface RestTimerProps {
  totalSecs: number;
  status: RestTimerStatus;
  /** Remaining time while running; ignored otherwise. */
  remainingMs: number;
  /** Whether Start and Skip are enabled (the screen owns the gating rule). */
  canAct: boolean;
  onStart: () => void;
  onSkip: () => void;
  /** Stop the alarm of a ringing timer. */
  onStop: () => void;
  /** Reset a running timer to idle: holding its badge for {@link RESET_HOLD_MS}. */
  onReset?: () => void;
}

/** How long the running badge must be held to reset the timer. */
export const RESET_HOLD_MS = 1000;

/** Fill and label colour of a finished (done or skipped) timer. */
const FINISHED_COLOR = Success;

function formatClock(totalSeconds: number): string {
  const secs = Math.max(0, totalSeconds);
  const minutes = Math.floor(secs / 60);
  const seconds = secs % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Presentational rest timer: a left-anchored bar filled to elapsed / total,
 * an m:ss label of the remaining time, and the controls for its status.
 * Empty while idle, filling left to right while running, full while ringing,
 * full and green once done or skipped. The fill is animated on the UI thread:
 * each status change starts one linear timing over the remaining rest, so the
 * bar moves smoothly between the screen's ticks. The screen drives the
 * countdown and the alarm.
 */
export function RestTimer({
  totalSecs,
  status,
  remainingMs,
  canAct,
  onStart,
  onSkip,
  onStop,
  onReset,
}: RestTimerProps) {
  const theme = useTheme();
  const totalMs = totalSecs * 1000;
  const remaining =
    status === "idle" ? totalMs : status === "running" ? Math.min(remainingMs, totalMs) : 0;
  const finished = status === "done" || status === "skipped";

  // Latest remaining time, read when the status changes (not on every tick,
  // which would restart the animation).
  const remainingRef = useRef(remaining);
  useEffect(() => {
    remainingRef.current = remaining;
  }, [remaining]);

  const progress = useSharedValue(status === "idle" ? 0 : 1);
  useEffect(() => {
    cancelAnimation(progress);
    if (status === "running" && totalMs > 0) {
      const left = Math.max(0, remainingRef.current);
      progress.value = 1 - left / totalMs;
      progress.value = withTiming(1, { duration: left, easing: Easing.linear });
    } else {
      progress.value = status === "idle" ? 0 : 1;
    }
  }, [status, totalMs, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(1, Math.max(0, progress.value)) * 100}%`,
  }));

  return (
    <View style={styles.row}>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <Animated.View
          style={[
            styles.fill,
            fillStyle,
            status === "ringing" && styles.fillRinging,
            finished && styles.fillFinished,
          ]}
        />
      </View>
      <ThemedText style={[styles.clock, finished && styles.finishedLabel]}>
        {formatClock(Math.ceil(remaining / 1000))}
      </ThemedText>

      {status === "idle" && (
        <>
          <IconButton
            symbol={{ ios: "chevron.forward.2", android: "keyboard_double_arrow_right" }}
            label="Skip rest timer"
            variant="soft"
            disabled={!canAct}
            onPress={onSkip}
          />
          <IconButton
            symbol={{ ios: "timer", android: "timer" }}
            label="Start rest timer"
            variant="accent"
            disabled={!canAct}
            onPress={onStart}
          />
        </>
      )}

      {status === "ringing" && (
        <IconButton
          symbol={{ ios: "stop.fill", android: "stop" }}
          label="Stop alarm"
          variant="alert"
          onPress={onStop}
        />
      )}

      {status === "running" && onReset ? (
        // Hold, not tap, so a stray touch never drops a countdown.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Resting"
          accessibilityHint="Hold to reset the rest timer"
          accessibilityActions={[{ name: "longpress", label: "Reset rest timer" }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === "longpress") onReset();
          }}
          onLongPress={onReset}
          delayLongPress={RESET_HOLD_MS}
        >
          <StatusBadge status="running" decorative />
        </Pressable>
      ) : (
        (status === "running" || finished) && <StatusBadge status={status} />
      )}
    </View>
  );
}

/** One half turn, and the pause-free loop of them: slow start, quick middle, slow stop. */
const HALF_TURN_MS = 1100;
const HEAVY_EASE = Easing.bezier(0.9, 0, 0.1, 1);

/**
 * The hourglass of a running timer: it turns 180 degrees at a time with a
 * heavy ease in and out, over and over. An hourglass looks the same after a
 * half turn, so the loop restarts from 0 without a visible jump.
 */
function SpinningHourglass() {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(
      withSequence(
        withTiming(180, { duration: HALF_TURN_MS, easing: HEAVY_EASE }),
        withTiming(360, { duration: HALF_TURN_MS, easing: HEAVY_EASE }),
      ),
      -1,
    );
    return () => cancelAnimation(turn);
  }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <SymbolView name={{ ios: "hourglass", android: "hourglass_top" }} size={Size.icon} tintColor={OnAccent} />
    </Animated.View>
  );
}

/**
 * What a running or finished timer shows in place of its buttons: a round
 * badge with an icon. `decorative` when a wrapping button labels it.
 */
function StatusBadge({ status, decorative = false }: { status: "running" | "done" | "skipped"; decorative?: boolean }) {
  const label = status === "running" ? "Resting" : status === "done" ? "Done" : "Skipped";
  return (
    <View
      // Inside the reset button the button carries the label instead.
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : label}
      accessibilityState={decorative ? undefined : { disabled: true }}
      style={[styles.badge, status === "running" ? styles.badgeRunning : styles.badgeFinished]}
    >
      {status === "running" && <SpinningHourglass />}
      {status === "done" && (
        <SymbolView name={{ ios: "checkmark", android: "check" }} size={Size.icon} tintColor={OnAccent} />
      )}
      {status === "skipped" && (
        <>
          <SymbolView
            name={{ ios: "chevron.forward.2", android: "keyboard_double_arrow_right" }}
            size={Size.badgeIcon}
            tintColor={OnAccent}
          />
          <SymbolView name={{ ios: "checkmark", android: "check" }} size={Size.badgeIcon} tintColor={OnAccent} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: Radius.pill,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: Accent,
  },
  fillRinging: {
    backgroundColor: Alert,
  },
  fillFinished: {
    backgroundColor: FINISHED_COLOR,
  },
  finishedLabel: {
    color: FINISHED_COLOR,
  },
  clock: {
    ...Type.label,
    fontVariant: ["tabular-nums"],
    minWidth: 40,
    textAlign: "right",
  },
  badge: {
    minWidth: Size.iconButton,
    height: Size.iconButton,
    borderRadius: Radius.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeRunning: {
    backgroundColor: Accent,
  },
  badgeFinished: {
    backgroundColor: FINISHED_COLOR,
  },
});
