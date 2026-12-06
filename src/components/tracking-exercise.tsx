import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, StyleSheet, View, type TextInput } from "react-native";

import { Spacing, Type, Radius } from "@/constants/theme";
import { FilledInput } from "@/components/filled-input";
import { IconButton } from "@/components/icon-button";
import { RestTimer, type RestTimerProps } from "@/components/rest-timer";
import { SetCarousel } from "@/components/set-carousel";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { TrackingSetRow } from "@/components/tracking-set-row";
import { useTheme } from "@/hooks/use-theme";

export interface TrackingExerciseSet {
  setIdx: number;
  reps: number;
  /** The exercise's RIR target, the same for every set. */
  targetRir?: number;
  weight: number;
  /** Slider range and step. */
  range: { min: number; max: number; step: number };
  /** The set is completed (recorded): shown, but its controls ignore input. */
  readOnly?: boolean;
  /** The rest timer after this set (every set has one, the last included). */
  timer?: Pick<RestTimerProps, "totalSecs" | "status" | "remainingMs" | "endsAt" | "canAct"> & {
    /** The set can be un-recorded by holding its finished badge (an exercise's last stored set). */
    canUndo?: boolean;
  };
}

export interface TrackingExerciseProps {
  name: string;
  tips?: string | null;
  sets: TrackingExerciseSet[];
  /** Index in `sets` of the set shown. */
  shownSet: number;
  /** An arrow was pressed: show set `index`. */
  onShownSetChange: (index: number) => void;
  feedback: string;
  /** Every timer of the exercise is consumed: the feedback is view-only, with no clear button. */
  feedbackLocked?: boolean;
  /** `index` is the 0-based position of the set in `sets`. */
  onRepsChange: (index: number, reps: number) => void;
  onWeightChange: (index: number, weight: number) => void;
  onTimerStart: (index: number) => void;
  onTimerSkip: (index: number) => void;
  /** Skip a timer with its set's reps set to 0 (Skip held). */
  onTimerSkipZero?: (index: number) => void;
  /** Stop the ringing alarm. */
  onTimerStop: () => void;
  /** Reset a running timer to idle (its badge held). */
  onTimerReset?: (index: number) => void;
  /** Un-record a finished set (its badge held); offered only where the set's timer has `canUndo`. */
  onTimerUndo?: (index: number) => void;
  /** End a running timer in its final countdown (its badge tapped). */
  onTimerEndEarly?: (index: number) => void;
  /** A stopped alarm's hourglass wound down. */
  onTimerSettled?: (index: number) => void;
  onFeedbackChange: (text: string) => void;
  /** Editing ended: persist the current feedback. */
  onFeedbackCommit: () => void;
  onFeedbackClear: () => void;
}

/**
 * Tracking-screen exercise card: name, tips (once, when present), a "Set k /
 * n" header with previous / next arrows (disabled at the ends), the shown set
 * (its row and its rest timer, every set having one) in a carousel that
 * slides between sets, and a feedback field with a clear button (view-only,
 * without it, once every timer of the exercise is consumed). All values
 * and callbacks come from props; the screen owns which set is shown.
 */
export function TrackingExercise({
  name,
  tips,
  sets,
  shownSet,
  onShownSetChange,
  feedback,
  feedbackLocked = false,
  onRepsChange,
  onWeightChange,
  onTimerStart,
  onTimerSkip,
  onTimerSkipZero,
  onTimerStop,
  onTimerReset,
  onTimerEndEarly,
  onTimerSettled,
  onTimerUndo,
  onFeedbackChange,
  onFeedbackCommit,
  onFeedbackClear,
}: TrackingExerciseProps) {
  const theme = useTheme();
  // Closing the keyboard (Android back or its hide key) leaves the field
  // focused: blur it, so the edit ends and is recorded like any other
  // (R-TRK-13). Listening only while focused.
  const feedbackRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [feedbackFocused, setFeedbackFocused] = useState(false);
  useEffect(() => {
    if (!feedbackFocused) return;
    const sub = Keyboard.addListener("keyboardDidHide", () => feedbackRef.current?.blur());
    return () => sub.remove();
  }, [feedbackFocused]);
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.header}>
        <ThemedText style={styles.name}>{name}</ThemedText>
        {tips ? (
          <ThemedText themeColor="textSecondary" style={styles.tips}>
            {tips}
          </ThemedText>
        ) : null}
      </View>

      {sets.length > 0 && (
        <View style={styles.setHeader}>
          <SetArrow
            direction="previous"
            disabled={shownSet <= 0}
            onPress={() => onShownSetChange(shownSet - 1)}
          />
          <ThemedText style={styles.setTitle}>
            Set {sets[shownSet]?.setIdx ?? shownSet + 1} / {sets.length}
          </ThemedText>
          <SetArrow
            direction="next"
            disabled={shownSet >= sets.length - 1}
            onPress={() => onShownSetChange(shownSet + 1)}
          />
        </View>
      )}

      <SetCarousel
        index={shownSet}
        renderItem={(index) => {
          const set = sets[index];
          if (!set) return null;
          return (
            <View style={styles.set}>
              <TrackingSetRow
                key={set.setIdx}
                setIdx={set.setIdx}
                reps={set.reps}
                targetRir={set.targetRir}
                weight={set.weight}
                range={set.range}
                readOnly={set.readOnly}
                onRepsChange={(reps) => onRepsChange(index, reps)}
                onWeightChange={(weight) => onWeightChange(index, weight)}
              />
              {set.timer && (
                <RestTimer
                  totalSecs={set.timer.totalSecs}
                  status={set.timer.status}
                  remainingMs={set.timer.remainingMs}
                  endsAt={set.timer.endsAt}
                  canAct={set.timer.canAct}
                  onUndo={set.timer.canUndo && onTimerUndo ? () => onTimerUndo(index) : undefined}
                  onStart={() => onTimerStart(index)}
                  onSkip={() => onTimerSkip(index)}
                  onSkipZero={onTimerSkipZero && (() => onTimerSkipZero(index))}
                  onStop={onTimerStop}
                  onReset={onTimerReset && (() => onTimerReset(index))}
                  onEndEarly={onTimerEndEarly && (() => onTimerEndEarly(index))}
                  onSettled={onTimerSettled && (() => onTimerSettled(index))}
                />
              )}
            </View>
          );
        }}
      />

      <View style={styles.feedbackRow}>
        <FilledInput
          ref={feedbackRef}
          value={feedback}
          onChangeText={onFeedbackChange}
          // Every end of an edit records it: focus lost, Enter (which blurs
          // instead of adding a line break), or the keyboard closed.
          onEndEditing={onFeedbackCommit}
          onFocus={() => setFeedbackFocused(true)}
          onBlur={() => setFeedbackFocused(false)}
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          placeholder="Feedback"
          multiline
          editable={!feedbackLocked}
          accessibilityState={{ disabled: feedbackLocked }}
          style={[styles.feedbackInput, feedbackLocked && { color: theme.textSecondary }]}
        />
        {!feedbackLocked && (
          <IconButton
            symbol={{ ios: "xmark.circle", android: "cancel" }}
            label={`Clear feedback for ${name}`}
            disabled={feedback === ""}
            onPress={onFeedbackClear}
            tint={theme.textSecondary}
          />
        )}
      </View>
    </ThemedView>
  );
}

/** A previous / next arrow of the set header. */
function SetArrow({
  direction,
  disabled,
  onPress,
}: {
  direction: "previous" | "next";
  disabled: boolean;
  onPress: () => void;
}) {
  const previous = direction === "previous";
  return (
    <IconButton
      symbol={
        previous
          ? { ios: "chevron.left", android: "chevron_left" }
          : { ios: "chevron.right", android: "chevron_right" }
      }
      label={previous ? "Previous set" : "Next set"}
      variant="soft"
      disabled={disabled}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  name: {
    ...Type.subheading,
    fontWeight: "600",
  },
  tips: {
    ...Type.label,
  },
  setHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  setTitle: {
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  set: {
    gap: Spacing.three,
  },
  feedbackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  feedbackInput: {
    flex: 1,
  },
});
