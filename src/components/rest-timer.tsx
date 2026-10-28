import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { Spacing } from "@/constants/theme";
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
  /** Whether Start is enabled (the screen owns the gating rule). */
  canStart: boolean;
  /** Whether Skip is enabled (same gate as Start). */
  canSkip: boolean;
  onStart: () => void;
  onSkip: () => void;
  /** Stop the alarm of a ringing timer. */
  onStop: () => void;
}

/** Fill and label colour of a finished (done or skipped) timer. */
const FINISHED_COLOR = "#30a46c";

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
  canStart,
  canSkip,
  onStart,
  onSkip,
  onStop,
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
          <Pressable
            accessibilityLabel="Skip rest timer"
            accessibilityState={{ disabled: !canSkip }}
            disabled={!canSkip}
            onPress={onSkip}
            style={({ pressed }) => [
              styles.button,
              styles.outlined,
              { borderColor: theme.textSecondary },
              !canSkip && styles.buttonDisabled,
              pressed && { opacity: 0.6 },
            ]}
          >
            <ThemedText themeColor="textSecondary" style={styles.outlinedLabel}>
              Skip
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityLabel="Start rest timer"
            accessibilityState={{ disabled: !canStart }}
            disabled={!canStart}
            onPress={onStart}
            style={({ pressed }) => [
              styles.button,
              styles.filled,
              !canStart && styles.buttonDisabled,
              pressed && { opacity: 0.8 },
            ]}
          >
            <ThemedText style={styles.filledLabel}>Rest</ThemedText>
          </Pressable>
        </>
      )}

      {status === "ringing" && (
        <Pressable
          accessibilityLabel="Stop alarm"
          onPress={onStop}
          style={({ pressed }) => [styles.button, styles.stop, pressed && { opacity: 0.8 }]}
        >
          <ThemedText style={styles.filledLabel}>Stop</ThemedText>
        </Pressable>
      )}

      {(status === "running" || finished) && (
        <View
          accessibilityState={{ disabled: true }}
          style={[
            styles.button,
            finished ? styles.finished : [styles.filled, styles.buttonDisabled],
          ]}
        >
          <ThemedText style={styles.filledLabel}>
            {status === "running" ? "Resting" : status === "done" ? "Done" : "Skipped"}
          </ThemedText>
        </View>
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
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: "#3c87f7",
  },
  fillRinging: {
    backgroundColor: "#e5484d",
  },
  fillFinished: {
    backgroundColor: FINISHED_COLOR,
  },
  finishedLabel: {
    color: FINISHED_COLOR,
  },
  clock: {
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    minWidth: 40,
    textAlign: "right",
  },
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  filled: {
    backgroundColor: "#3c87f7",
  },
  finished: {
    backgroundColor: FINISHED_COLOR,
  },
  outlined: {
    borderWidth: 1,
  },
  stop: {
    backgroundColor: "#e5484d",
    paddingHorizontal: Spacing.four,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  filledLabel: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
  outlinedLabel: {
    fontWeight: "600",
    fontSize: 14,
  },
});
