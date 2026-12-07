import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { attempt, showConfirm, showDialog } from "@/components/dialog";
import { showInProgressChoice } from "@/components/in-progress-choice";
import { NewPlanCard } from "@/components/new-plan-card";
import { PrimaryButton } from "@/components/primary-button";
import { SummaryCard } from "@/components/summary-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useInProgressSession, useInProgressSessionChange } from "@/hooks/use-in-progress-session";
import { isTrackingPlan, sessionInProgress, startSession } from "@/services/tracking";
import type { PlanCard } from "@/services/types";
import { deletePlan, getActivePlans } from "@/services/workout";
import { formatMinutes } from "@/utils/date";
import { planColor } from "@/utils/plan-color";

/** "Last tracked 21 Oct", with the year when it is not the current one. */
function formatLastTracked(iso: string): string {
  const date = new Date(iso);
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return `Last tracked ${date.toLocaleDateString(undefined, options)}`;
}

// Workouts tab — home screen. Lists active plans in MRU order; while a
// session is in progress, the shared Resume card shows above the tab bar
// (the tracked plan's card stays listed as usual). Tapping a plan
// card starts tracking (subject to the single in-progress session rule),
// holding a card offers View/Edit/Delete. The screen holds no domain logic —
// the services own the rules and their errors are shown as they are.
export default function WorkoutsHome() {
  const [plans, setPlans] = useState<PlanCard[] | null>(null);
  const { refresh } = useInProgressSession();

  // Refetch every time the screen gains focus: returning from create,
  // edit, tracking, or a delete must show a current list (MRU order
  // shifts once a session completes).
  const refreshPlans = useCallback(() => {
    attempt("Could not load workouts", () => setPlans(getActivePlans()));
  }, []);
  // Set once a card tap opens tracking, until the screen is focused again: a
  // second tap landing before the push completes must not push it twice.
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
      refreshPlans();
    }, [refreshPlans]),
  );

  // After a session is completed or discarded (here or from the Resume
  // card), `refresh` reloads the shared session and the plan order shifts.
  useInProgressSessionChange(refreshPlans);

  /** Run a service action and refetch the list once it succeeds. */
  const act = useCallback(
    (action: () => void) => {
      if (attempt("Something went wrong", action)) refresh();
    },
    [refresh],
  );

  // Card tap: start tracking unless a session is already in progress.
  const handleCardTap = (plan: PlanCard) => {
    if (opening.current) return;
    const openTracking = (planId: number) => {
      opening.current = true;
      router.push(`/workouts/tracking/${planId}`);
    };
    const inProgress = sessionInProgress();
    if (inProgress && isTrackingPlan(plan.id)) {
      // The tracked plan's own card (any version of its chain) resumes, on the
      // version the session was started on.
      openTracking(inProgress.planId);
    } else if (inProgress) {
      showInProgressChoice(inProgress, refresh);
    } else if (attempt("Cannot start tracking", () => startSession(plan.id))) {
      openTracking(plan.id);
    }
  };

  // Card long-press: View / Edit / Delete context menu.
  const handleCardLongPress = (plan: PlanCard) => {
    showDialog(plan.title, "Choose an action", [
      { text: "View", onPress: () => router.push(`/workouts/view/${plan.id}`) },
      { text: "Edit", onPress: () => router.push(`/workouts/edit/${plan.id}`) },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          showConfirm(
            "Delete this plan?",
            `"${plan.title}" will be removed from the home screen.`,
            "Delete",
            () => act(() => deletePlan(plan.id)),
            true,
          ),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {plans !== null && plans.length === 0 ? (
        <View style={styles.empty}>
          <ThemedText themeColor="textSecondary">No plans yet.</ThemedText>
          <PrimaryButton label="Create your first plan" onPress={() => router.push("/workouts/create")} />
        </View>
      ) : (
        <View style={styles.list}>
          {plans?.map((plan) => (
            <SummaryCard
              key={plan.id}
              title={plan.title}
              details={[
                plan.lastTrackedAt !== undefined ? formatLastTracked(plan.lastTrackedAt) : "Never tracked",
                plan.estimatedDurationSeconds !== undefined
                  ? `${formatMinutes(plan.estimatedDurationSeconds)} estimated duration`
                  : "No duration estimate",
              ]}
              onPress={() => handleCardTap(plan)}
              onLongPress={() => handleCardLongPress(plan)}
              markColor={planColor(plan.colorSlot)}
            />
          ))}
          {plans !== null && <NewPlanCard onPress={() => router.push("/workouts/create")} />}
        </View>
      )}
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
    flexGrow: 1,
  },
  list: {
    gap: Spacing.two,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
  },
});
