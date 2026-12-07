import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useAppBarActions } from "@/components/app-bar-actions";
import { CenteredMessage } from "@/components/centered-message";
import { CloseButton } from "@/components/close-button";
import { attempt, showConfirm } from "@/components/dialog";
import { ExerciseBlock } from "@/components/exercise-block";
import { PrimaryButton } from "@/components/primary-button";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useFocusLoad } from "@/hooks/use-focus-load";
import { getPlanDetail, reactivatePlan } from "@/services/workout";
import type { PlanDetail } from "@/services/types";

/** This screen's route name on the root stack. */
const VIEW_ROUTE = "workouts/view/[planId]";

/**
 * Read-only plan view: title, a link to the parent version (when there is
 * one), the exercises in order, and a Reactivate control when the viewed
 * plan itself is archived. Any plan version, active or archived, can be
 * viewed. The app bar's X closes the whole chain of views walked through
 * parent links; Back still closes one.
 */
export default function ViewScreen() {
  const params = useLocalSearchParams<{ planId: string }>();
  const planId = Number(params.planId);
  const navigation = useNavigation();
  // undefined until the first load; null when the plan does not exist.
  const [plan, setPlan] = useState<PlanDetail | null | undefined>(undefined);

  // Pop every consecutive view screen on top of the stack, read at press
  // time, back to whatever opened the first one (home list, session, ...).
  const closeChain = () => {
    const routes = navigation.getState()?.routes ?? [];
    let count = 0;
    while (count < routes.length && routes[routes.length - 1 - count].name === VIEW_ROUTE) count++;
    // A chain filling the whole stack (a deep link) has nothing to return to.
    if (count < routes.length) router.dismiss(count);
    else router.back();
  };
  useAppBarActions(<CloseButton onPress={closeChain} />);

  // Loaded before the first frame, so the view slides in filled. Refetched
  // on focus: a reactivation from a deeper view (reached through the parent
  // link) changes the chain, so this view must not show stale state.
  useFocusLoad(
    useCallback(() => {
      attempt("Could not load plan", () => setPlan(getPlanDetail(planId)));
    }, [planId]),
  );

  if (plan === undefined) return null;
  if (plan === null) {
    return <CenteredMessage text="Plan not found" />;
  }

  const { parent } = plan;

  const confirmReactivate = () =>
    showConfirm(
      `Reactivate ${plan.title}?`,
      plan.hasChild
        ? "A copy of this version becomes the active version of the plan."
        : "This version becomes the active version again.",
      "Reactivate",
      () => {
        if (attempt("Could not reactivate plan", () => reactivatePlan(plan.id))) router.back();
      },
    );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <ThemedText type="title">{plan.title}</ThemedText>
        {parent && (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push(`/workouts/view/${parent.id}`)}
          >
            <ThemedText type="link">From: {parent.title}</ThemedText>
          </Pressable>
        )}
        {plan.archived && <PrimaryButton label="Reactivate" onPress={confirmReactivate} />}
      </View>

      <View style={styles.list}>
        {plan.exercises.map((exercise, index) => (
          <ExerciseBlock key={index} exercise={exercise} />
        ))}
      </View>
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
  header: {
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.two,
  },
});
