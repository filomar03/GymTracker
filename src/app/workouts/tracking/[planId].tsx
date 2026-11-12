import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";

import { ActionFooter } from "@/components/action-footer";
import { CenteredMessage } from "@/components/centered-message";
import { PrimaryButton } from "@/components/primary-button";
import { TrackingHeader } from "@/components/tracking-header";
import { TrackingExercise, type TrackingExerciseSet } from "@/components/tracking-exercise";
import { Spacing } from "@/constants/theme";
import { useTrackingSession } from "@/hooks/use-tracking-session";
import { sliderRange } from "@/services/tracking";
import { canActOn, exerciseDone, isCompleted } from "@/utils/tracking-timers";

/**
 * Tracking screen for the in-progress session of the routed plan: one card
 * per exercise, each showing one set at a time; a completed set is
 * read-only. The screen never starts a session (home does); without one for
 * this plan it shows a message. State, timers, the shown sets and writes live
 * in `useTrackingSession`.
 */
export default function TrackingScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const {
    loaded,
    timers,
    shownSets,
    showSet,
    now,
    handleRepsChange,
    handleWeightChange,
    handleTimerStart,
    handleTimerSkip,
    handleTimerReset,
    stopRinging,
    setFeedbackText,
    commitFeedback,
    clearFeedback,
    handleComplete,
  } = useTrackingSession(Number(planId));

  if (loaded === undefined) return null;

  if (loaded === null) return <CenteredMessage text="No session in progress for this plan" />;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TrackingHeader title={loaded.state.plan.title} startedAt={loaded.startedAt} />

        {loaded.state.exercises.map((ex, e) => {
          const row = timers[e] ?? [];
          const sets: TrackingExerciseSet[] = ex.sets.map((set, i) => {
            const timer = row[i];
            const canAct = canActOn(timers, e, i);
            return {
              setIdx: set.setIdx,
              reps: set.reps,
              weight: set.weight,
              range: sliderRange(loaded.seeds[e][i], ex.sliderStep),
              readOnly: timer !== undefined && isCompleted(timer),
              timer: timer && {
                totalSecs: set.restSecs,
                status: timer.status,
                remainingMs: timer.status === "running" ? Math.max(0, timer.endsAt - now) : 0,
                canAct,
              },
            };
          });
          return (
            <TrackingExercise
              key={e}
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
              onTimerStop={stopRinging}
              onTimerReset={(i) => handleTimerReset(e, i)}
              onFeedbackChange={(text) => setFeedbackText(e, text)}
              onFeedbackCommit={() => commitFeedback(e)}
              onFeedbackClear={() => clearFeedback(e)}
            />
          );
        })}
      </ScrollView>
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
});
