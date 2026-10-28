import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { attempt, showConfirm, showDialog } from "@/components/dialog";
import { PrimaryButton } from "@/components/primary-button";
import { SummaryCard } from "@/components/summary-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
  completeSession,
  deleteSession,
  sessionInProgress,
  startSession,
} from "@/services/tracking";
import type { InProgressSession, PlanCard } from "@/services/types";
import { deletePlan, getActivePlans } from "@/services/workout";
import { formatMinutes } from "@/utils/date";

/** "Last tracked 21 Oct", with the year when it is not the current one. */
function formatLastTracked(iso: string): string {
  const date = new Date(iso);
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return `Last tracked ${date.toLocaleDateString(undefined, options)}`;
}

// Workouts tab — home screen. Lists active plans in MRU order; tapping a
// card starts tracking (subject to the single in-progress session rule),
// holding a card offers View/Edit/Delete. The screen holds no domain logic —
// the services own the rules and their errors are shown as they are.
export default function WorkoutsHome() {
  const [plans, setPlans] = useState<PlanCard[] | null>(null);

  // Refetch every time the screen gains focus: returning from create,
  // edit, tracking, or a delete must show a current list (MRU order
  // shifts once a session completes).
  const refresh = useCallback(() => {
    attempt("Could not load workouts", () => setPlans(getActivePlans()));
  }, []);
  useFocusEffect(refresh);

  /** Run a service action and refetch the list once it succeeds. */
  const act = useCallback(
    (action: () => void) => {
      if (attempt("Something went wrong", action)) refresh();
    },
    [refresh],
  );

  // The single in-progress session choice: resume, complete, or discard.
  // Presented on app startup and whenever a card is tapped while a
  // session is in progress; no new session is started in that case.
  const showInProgressPopup = useCallback(
    (session: InProgressSession) => {
      showDialog(
        `In progress: ${session.planTitle}`,
        "A workout session is still in progress. Resume it, complete it, or discard it.",
        [
          { text: "Resume", onPress: () => router.push(`/workouts/tracking/${session.planId}`) },
          { text: "Complete", onPress: () => act(() => completeSession(session.id)) },
          {
            text: "Discard",
            style: "destructive",
            onPress: () =>
              showConfirm(
                "Discard this session?",
                "Its recorded data will be removed.",
                "Discard",
                () => act(() => deleteSession(session.id)),
                true,
              ),
          },
          { text: "Cancel", style: "cancel" },
        ],
      );
    },
    [act],
  );

  // App startup: the home screen is the landing route, so the in-progress
  // check runs on first mount only (not on every focus).
  const mountedRef = useRef(false);
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    const inProgress = sessionInProgress();
    if (inProgress) showInProgressPopup(inProgress);
  }, [showInProgressPopup]);

  // Card tap: start tracking unless a session is already in progress.
  const handleCardTap = (plan: PlanCard) => {
    const inProgress = sessionInProgress();
    if (inProgress) {
      showInProgressPopup(inProgress);
    } else if (attempt("Cannot start tracking", () => startSession(plan.id))) {
      router.push(`/workouts/tracking/${plan.id}`);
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
                  ? formatMinutes(plan.estimatedDurationSeconds)
                  : "No duration estimate",
              ]}
              onPress={() => handleCardTap(plan)}
              onLongPress={() => handleCardLongPress(plan)}
            />
          ))}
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
