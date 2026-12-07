import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Accent, Alert, OnAccent, Radius, Size, Spacing, Success, Type } from "@/constants/theme";
import { HoldDetector } from "@/components/hold-detector";
import { IconButton } from "@/components/icon-button";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { elapsedFraction, FINAL_WINDOW_MS, finalWindowStart } from "@/utils/tracking-timers";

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
  /** Remaining time while running, for the label (the screen's tick); ignored otherwise. */
  remainingMs: number;
  /**
   * Wall-clock end of a running timer (`Date.now()` based): the bar is filled
   * from it on every frame. Without it the end is taken as `remainingMs` from now.
   */
  endsAt?: number;
  /** Whether Start and Skip are enabled (the screen owns the gating rule). */
  canAct: boolean;
  onStart: () => void;
  onSkip: () => void;
  /** Skip with 0 reps: Skip held for {@link RESET_HOLD_MS}, or its accessibility action. */
  onSkipZero?: () => void;
  /** Stop the alarm of a ringing timer. */
  onStop: () => void;
  /** Reset a running timer to idle: holding its badge for {@link RESET_HOLD_MS}. */
  onReset?: () => void;
  /** End a running timer as done, without ringing: a tap on its badge in the final countdown. */
  onEndEarly?: () => void;
  /** A stopped alarm's hourglass finished its half turn: the done check is shown. */
  onSettled?: () => void;
  /**
   * Un-record a finished timer's set: holding its done or skipped badge for
   * {@link RESET_HOLD_MS}. The screen passes it only to the set that may be
   * un-recorded (an exercise's last stored set).
   */
  onUndo?: () => void;
}

/**
 * Half a second, about Android's own long press: how long the running badge
 * is held to reset the timer, Skip to skip with 0 reps, and the last finished
 * badge to un-record its set.
 */
export const RESET_HOLD_MS = 500;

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
 * Empty while idle, filling left to right while running (fading to red over
 * the final countdown, when a tap on the badge ends the rest), full and red
 * while ringing (a red spinning hourglass that stops the alarm, winding down
 * its half turn before the done check), full and green once done or skipped.
 * While running, the fill is recomputed on the UI thread on every frame from
 * the wall-clock end, so it moves smoothly between the screen's ticks and
 * keeps up with time the device slept (an animation's clock stops then). The
 * screen drives the countdown and the alarm.
 */
export function RestTimer({
  totalSecs,
  status,
  remainingMs,
  endsAt,
  canAct,
  onStart,
  onSkip,
  onSkipZero,
  onStop,
  onReset,
  onEndEarly,
  onSettled,
  onUndo,
}: RestTimerProps) {
  const theme = useTheme();
  const totalMs = totalSecs * 1000;
  const remaining =
    status === "idle" ? totalMs : status === "running" ? Math.min(remainingMs, totalMs) : 0;

  // A stopped alarm winds down: the red hourglass finishes its half turn
  // before the done check shows (set while rendering, so no frame shows the
  // check first).
  const [shownStatus, setShownStatus] = useState(status);
  const [windingDown, setWindingDown] = useState(false);
  if (status !== shownStatus) {
    setShownStatus(status);
    setWindingDown(shownStatus === "ringing" && status === "done");
  }
  const alarmed = status === "ringing" || windingDown;
  const finished = (status === "done" || status === "skipped") && !windingDown;
  const hourglass = status === "running" || alarmed;
  // The final countdown: a tap on the badge ends the rest.
  const inWindow = status === "running" && remaining <= FINAL_WINDOW_MS;

  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  }, [onSettled]);
  const settle = () => {
    setWindingDown(false);
    onSettledRef.current?.();
  };

  // Latest remaining time, read when the status changes (not on every tick).
  const remainingRef = useRef(remaining);
  useEffect(() => {
    remainingRef.current = remaining;
  }, [remaining]);

  // The bar's fill, 0..1: empty while idle, full once over, and while running
  // the wall-clock time elapsed, set on every frame from `end`. The first
  // render already shows the right fill (a remount after time away).
  const [initialFill] = useState(() =>
    status === "idle" ? 0 : status === "running" ? elapsedFraction(endsAt ?? Date.now() + remaining, totalMs, Date.now()) : 1,
  );
  const progress = useSharedValue(initialFill);
  const end = useSharedValue(0);
  const total = useSharedValue(totalMs);
  const onFrame = useCallback(() => {
    "worklet";
    progress.set(elapsedFraction(end.get(), total.get(), Date.now()));
  }, [progress, end, total]);
  const frame = useFrameCallback(onFrame, false);
  const running = status === "running";
  useEffect(() => {
    end.set(endsAt ?? Date.now() + remainingRef.current);
    total.set(totalMs);
    progress.set(status === "idle" ? 0 : running ? elapsedFraction(end.get(), totalMs, Date.now()) : 1);
    frame.setActive(running);
  }, [status, running, endsAt, totalMs, end, total, progress, frame]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(1, Math.max(0, progress.get())) * 100}%`,
  }));
  // The fill's and the hourglass badge's colour. Over the final countdown
  // they fade from Accent to Alert, following the fill's progress.
  // Always set here: an animated colour stays on the view once applied, so
  // it can't be dropped in favour of a static style.
  const windowStart = finalWindowStart(totalMs);
  const colour = status === "running" ? null : alarmed ? Alert : finished ? FINISHED_COLOR : Accent;
  const colourStyle = useAnimatedStyle(() => ({
    backgroundColor: colour ?? interpolateColor(progress.get(), [windowStart, 1], [Accent, Alert]),
  }));

  const canEnd = inWindow && onEndEarly !== undefined;
  const hint = canEnd
    ? onReset
      ? "Tap to end the rest, hold to reset"
      : "Tap to end the rest"
    : onReset
      ? "Hold to reset the rest timer"
      : undefined;

  return (
    <View style={styles.row}>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <Animated.View
          style={[
            styles.fill,
            fillStyle,
            alarmed && styles.fillRinging,
            finished && styles.fillFinished,
            colourStyle,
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
            {...(onSkipZero && {
              // A long press doesn't also fire the tap, so a hold never skips twice.
              onHold: onSkipZero,
              delayLongPress: RESET_HOLD_MS,
              accessibilityHint: "Hold to skip the set with 0 reps",
              accessibilityActions: [{ name: "longpress", label: "Skip set with 0 reps" }],
              onAccessibilityAction: (event) => {
                if (event.nativeEvent.actionName === "longpress") onSkipZero();
              },
            })}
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

      {hourglass && (
        // One element from running through ringing to the end of the wind-down,
        // so the hourglass keeps turning without a restart.
        <HoldBadge
          {...(status === "running"
            ? {
                // Hold, not tap, so a stray touch never drops a countdown; a
                // tap only ends it in its last seconds.
                label: "Resting",
                hint,
                onHold: onReset,
                holdLabel: "Reset rest timer",
                onTap: canEnd ? onEndEarly : undefined,
                tapLabel: "End rest",
              }
            : windingDown
              ? { label: "Done", disabled: true }
              : { label: "Stop alarm", onTap: onStop })}
        >
          <HourglassBadge red={alarmed} colourStyle={colourStyle} spinning={!windingDown} onStopped={settle} />
        </HoldBadge>
      )}

      {finished &&
        (onUndo ? (
          <HoldBadge
            label={status === "done" ? "Done" : "Skipped"}
            hint="Hold to remove the set"
            onHold={onUndo}
            holdLabel="Remove set"
          >
            <StatusBadge status={status} decorative />
          </HoldBadge>
        ) : (
          <StatusBadge status={status} />
        ))}
    </View>
  );
}

/** One half turn, and the pause-free loop of them: slow start, quick middle, slow stop. */
const HALF_TURN_MS = 1100;
const HEAVY_EASE = Easing.bezier(0.9, 0, 0.1, 1);

/**
 * The hourglass of a running or ringing timer: it turns 180 degrees at a time
 * with a heavy ease in and out, over and over. An hourglass looks the same
 * after a half turn, so the loop restarts from 0 without a visible jump. When
 * `spinning` turns off it finishes the half turn it is in, gently, then calls
 * `onStopped`.
 */
function SpinningHourglass({ spinning, onStopped }: { spinning: boolean; onStopped: () => void }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (spinning) {
      turn.value = withRepeat(
        withSequence(
          withTiming(180, { duration: HALF_TURN_MS, easing: HEAVY_EASE }),
          withTiming(360, { duration: HALF_TURN_MS, easing: HEAVY_EASE }),
        ),
        -1,
      );
      return () => cancelAnimation(turn);
    }
    cancelAnimation(turn);
    const from = turn.value;
    const to = Math.ceil(from / 180) * 180;
    turn.value = withTiming(
      to,
      { duration: ((to - from) / 180) * HALF_TURN_MS, easing: Easing.out(Easing.quad) },
      (complete) => {
        if (complete) runOnJS(onStopped)();
      },
    );
    // onStopped is the latest settle; the wind-down starts once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <SymbolView name={{ ios: "hourglass", android: "hourglass_top" }} size={Size.icon} tintColor={OnAccent} />
    </Animated.View>
  );
}

interface HoldBadgeProps {
  /** The button's label (the badge inside is decorative). */
  label: string;
  hint?: string;
  /** A half-second hold ({@link RESET_HOLD_MS}), also offered as the `longpress` action `holdLabel`. */
  onHold?: () => void;
  holdLabel?: string;
  /** A tap, also offered as the `activate` action `tapLabel` when given. */
  onTap?: () => void;
  tapLabel?: string;
  /** Shown but inert. */
  disabled?: boolean;
  children: ReactNode;
}

/**
 * A badge as a button: held for half a second and/or tapped, with matching
 * accessibility actions. A hold pulses and acts as soon as it is recognised,
 * with the finger still down (`HoldDetector`); its accessibility action acts
 * at once. With no action it is an image. The detector stays mounted while
 * the hold comes and goes, so the badge inside is never remounted.
 */
function HoldBadge({ label, hint, onHold, holdLabel, onTap, tapLabel, disabled = false, children }: HoldBadgeProps) {
  const actions = [
    ...(onHold && holdLabel ? [{ name: "longpress", label: holdLabel }] : []),
    ...(onTap && tapLabel ? [{ name: "activate", label: tapLabel }] : []),
  ];
  const interactive = !disabled && (onHold !== undefined || onTap !== undefined);
  return (
    <HoldDetector onHold={onHold} holdMs={RESET_HOLD_MS} enabled={!disabled}>
      <Pressable
        accessibilityRole={interactive ? "button" : "image"}
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={disabled ? { disabled: true } : undefined}
        accessibilityActions={actions.length > 0 ? actions : undefined}
        onAccessibilityAction={(event) => {
          if (disabled) return;
          if (event.nativeEvent.actionName === "longpress") onHold?.();
          if (event.nativeEvent.actionName === "activate" && tapLabel) onTap?.();
        }}
        disabled={disabled}
        onPress={onTap}
      >
        {children}
      </Pressable>
    </HoldDetector>
  );
}

/**
 * The round hourglass badge of a running timer (fading to red over its final
 * countdown) or of a ringing one (red), labelled by the button around it.
 */
function HourglassBadge({
  red = false,
  colourStyle,
  spinning,
  onStopped,
}: {
  red?: boolean;
  colourStyle: ReturnType<typeof useAnimatedStyle>;
  spinning: boolean;
  onStopped: () => void;
}) {
  return (
    <Animated.View style={[styles.badge, styles.badgeRunning, red && styles.badgeRinging, colourStyle]}>
      <SpinningHourglass spinning={spinning} onStopped={onStopped} />
    </Animated.View>
  );
}

/**
 * What a finished timer shows in place of its buttons: a round badge with an
 * icon. `decorative` when a wrapping hold button labels it.
 */
function StatusBadge({ status, decorative = false }: { status: "done" | "skipped"; decorative?: boolean }) {
  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : status === "done" ? "Done" : "Skipped"}
      accessibilityState={decorative ? undefined : { disabled: true }}
      style={[styles.badge, styles.badgeFinished]}
    >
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
  badgeRinging: {
    backgroundColor: Alert,
  },
  badgeFinished: {
    backgroundColor: FINISHED_COLOR,
  },
});
