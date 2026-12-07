import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";

import { ActionFooter } from "@/components/action-footer";
import { CenteredMessage } from "@/components/centered-message";
import { KeyboardScrollView } from "@/components/keyboard-scroll-view";
import { PrimaryButton } from "@/components/primary-button";
import { ThemedView } from "@/components/themed-view";
import { TrackingHeader } from "@/components/tracking-header";
import { TrackingExercise, type TrackingExerciseSet } from "@/components/tracking-exercise";
import { Radius, Size, Spacing } from "@/constants/theme";
import { useAfterTransition } from "@/hooks/use-after-transition";
import { useTrackingSession } from "@/hooks/use-tracking-session";
import { sliderRange } from "@/services/tracking";
import { scrollOffsetFor, type CardLayout } from "@/utils/tracking-scroll";
import { canActOn, canUndoAt, exerciseDone, isCompleted } from "@/utils/tracking-timers";

/**
 * Tracking screen for the in-progress session of the routed plan: one card
 * per exercise, each showing one set at a time; a completed set is
 * read-only. The screen never starts a session (home does); without one for
 * this plan it shows a message. State, timers, the shown sets and writes live
 * in `useTrackingSession`.
 *
 * The scroll view keeps a focused field a little above the keyboard (R-KBD-1)
 * and brings the exercise the hook asks for into view (R-TRK-16): it tracks
 * its offset, its height, the content height and each card's layout, and
 * scrolls once the asked-for card has been laid out.
 *
 * While the screen slides in, each exercise is a plain placeholder block, so
 * the first frame is cheap; the cards replace them once it has arrived (the
 * header and "Complete workout" are there from the start). The pending scroll
 * waits for the cards, as it waits for any card's layout.
 */
export default function TrackingScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const {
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
  } = useTrackingSession(Number(planId));
  const arrived = useAfterTransition();

  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const offsetRef = useRef(0);
  const viewportRef = useRef(0);
  const contentRef = useRef(0);
  const cardsRef = useRef<(CardLayout | undefined)[]>([]);
  // The exercise still to bring into view, kept until its card is laid out.
  const pendingRef = useRef<number | null>(null);

  /** Bring the pending exercise into view once everything it needs is measured. */
  const flushFocus = useCallback(() => {
    const exercise = pendingRef.current;
    const card = exercise === null ? undefined : cardsRef.current[exercise];
    if (!card || viewportRef.current === 0) return;
    pendingRef.current = null;
    const y = scrollOffsetFor(card, { offset: offsetRef.current, height: viewportRef.current }, contentRef.current);
    if (y !== null) scrollRef.current?.scrollTo?.({ y, animated: true });
  }, []);

  useEffect(() => {
    if (!focusRequest) return;
    pendingRef.current = focusRequest.exercise;
    flushFocus();
  }, [focusRequest, flushFocus]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onViewportLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportRef.current = event.nativeEvent.layout.height;
      flushFocus();
    },
    [flushFocus],
  );

  const onContentSizeChange = useCallback((_width: number, height: number) => {
    contentRef.current = height;
  }, []);

  const onCardLayout = useCallback(
    (e: number, event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      cardsRef.current[e] = { y, height };
      flushFocus();
    },
    [flushFocus],
  );

  if (loaded === undefined) return null;

  if (loaded === null) return <CenteredMessage text="No session in progress for this plan" />;

  return (
    <View style={styles.screen}>
      <KeyboardScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={onViewportLayout}
        onContentSizeChange={onContentSizeChange}
      >
        <TrackingHeader title={loaded.state.plan.title} startedAt={loaded.startedAt} />

        {!arrived && loaded.state.exercises.map((_ex, e) => (
          <ThemedView key={e} type="backgroundElement" testID={`exercise-placeholder-${e}`} style={styles.placeholder} />
        ))}

        {arrived && loaded.state.exercises.map((ex, e) => {
          const row = timers[e] ?? [];
          const sets: TrackingExerciseSet[] = ex.sets.map((set, i) => {
            const timer = row[i];
            const canAct = canActOn(timers, e, i);
            return {
              setIdx: set.setIdx,
              reps: set.reps,
              targetRir: set.targetRir,
              weight: set.weight,
              range: sliderRange(loaded.seeds[e][i], ex.sliderStep),
              readOnly: timer !== undefined && isCompleted(timer),
              timer: timer && {
                totalSecs: set.restSecs,
                status: timer.status,
                remainingMs: timer.status === "running" ? Math.max(0, timer.endsAt - now) : 0,
                endsAt: timer.status === "running" ? timer.endsAt : undefined,
                canAct,
                canUndo: canUndoAt(timers, loaded.state, e, i),
              },
            };
          });
          return (
            <View
              key={e}
              testID={`exercise-card-${e}`}
              onLayout={(event) => onCardLayout(e, event)}
            >
              <TrackingExercise
                name={ex.name}
                tips={ex.tips}
                sets={sets}
                shownSet={shownSets[e] ?? 0}
                onShownSetChange={(i) => showSet(e, i)}
                feedback={loaded.feedback[e]}
                feedbackLocked={exerciseDone(row)}
                onRepsChange={(i, reps) => handleRepsChange(e, i, reps)}
                onWeightChange={(i, weight) => handleWeightChange(e, i, weight)}
                onTimerStart={(i) => handleTimerStart(e, i)}
                onTimerSkip={(i) => handleTimerSkip(e, i)}
                onTimerSkipZero={(i) => handleTimerSkipZero(e, i)}
                onTimerStop={stopRinging}
                onTimerReset={(i) => handleTimerReset(e, i)}
                onTimerUndo={(i) => handleTimerUndo(e, i)}
                onTimerEndEarly={(i) => handleTimerEndEarly(e, i)}
                onTimerSettled={(i) => handleTimerSettled(e, i)}
                onFeedbackChange={(text) => setFeedbackText(e, text)}
                onFeedbackCommit={() => commitFeedback(e)}
                onFeedbackClear={() => clearFeedback(e)}
              />
            </View>
          );
        })}
      </KeyboardScrollView>
      <ActionFooter>
        <PrimaryButton label="Complete workout" onPress={handleComplete} />
      </ActionFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  placeholder: {
    height: Size.trackingPlaceholder,
    borderRadius: Radius.medium,
  },
});
