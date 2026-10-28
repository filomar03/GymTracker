import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/dialog";
import { PlanCard } from "@/components/plan-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
  completeSession,
  deleteSession,
  sessionInProgress,
  startSession,
} from "@/services/tracking";
import type { InProgressSession } from "@/services/types";
import { deletePlan, getActivePlans } from "@/services/workout";

type HomePlanCard = ReturnType<typeof getActivePlans>[number];

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Run a service action, refetch the list on success, and surface any
 * descriptive service error with an alert. The screen holds no domain
 * logic — the services own the rules.
 */
function runAction(action: () => void, onSuccess: () => void): void {
  try {
    action();
    onSuccess();
  } catch (err) {
    showDialog("Something went wrong", errorMessage(err));
  }
}

// Workouts tab — home screen. Lists active plans in MRU order; tapping a
// card starts tracking (subject to the single in-progress session rule),
// holding a card offers View/Edit/Delete.
export default function WorkoutsHome() {
  const [plans, setPlans] = useState<HomePlanCard[] | null>(null);

  const refresh = useCallback(() => {
    try {
      setPlans(getActivePlans());
    } catch (err) {
      showDialog("Could not load workouts", errorMessage(err));
    }
  }, []);

  // Refetch every time the screen gains focus: returning from create,
  // edit, tracking, or a delete must show a current list (MRU order
  // shifts once a session completes).
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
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
          {
            text: "Resume",
            onPress: () => router.push(`/workouts/tracking/${session.planId}`),
          },
          {
            text: "Complete",
            onPress: () => runAction(() => completeSession(session.id), refresh),
          },
          {
            text: "Discard",
            style: "destructive",
            onPress: () =>
              showDialog(
                "Discard this session?",
                "Its recorded data will be removed.",
                [
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () =>
                      runAction(() => deleteSession(session.id), refresh),
                  },
                  { text: "Cancel", style: "cancel" },
                ],
              ),
          },
          { text: "Cancel", style: "cancel" },
        ],
      );
    },
    [refresh],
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
  const handleCardTap = useCallback(
    (plan: HomePlanCard) => {
      const inProgress = sessionInProgress();
      if (inProgress) {
        showInProgressPopup(inProgress);
        return;
      }
      try {
        startSession(plan.id);
      } catch (err) {
        showDialog("Cannot start tracking", errorMessage(err));
        return;
      }
      router.push(`/workouts/tracking/${plan.id}`);
    },
    [showInProgressPopup],
  );

  // Card long-press: View / Edit / Delete context menu.
  const handleCardLongPress = useCallback(
    (plan: HomePlanCard) => {
      showDialog(plan.title, "Choose an action", [
        { text: "View", onPress: () => router.push(`/workouts/view/${plan.id}`) },
        { text: "Edit", onPress: () => router.push(`/workouts/edit/${plan.id}`) },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            showDialog(
              "Delete this plan?",
              `"${plan.title}" will be removed from the home screen.`,
              [
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () =>
                    runAction(() => deletePlan(plan.id), refresh),
                },
                { text: "Cancel", style: "cancel" },
              ],
            ),
        },
        { text: "Cancel", style: "cancel" },
      ]);
    },
    [refresh],
  );

  const goCreate = useCallback(() => router.push("/workouts/create"), []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {plans !== null && plans.length === 0 ? (
        <View style={styles.empty}>
          <ThemedText themeColor="textSecondary">No plans yet.</ThemedText>
          <Pressable onPress={goCreate} style={styles.createButton}>
            <ThemedText style={styles.createLabel}>Create your first plan</ThemedText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.list}>
          {plans?.map((plan) => (
            <PlanCard
              key={plan.id}
              title={plan.title}
              estimatedDurationSeconds={plan.estimatedDurationSeconds}
              lastTrackedAt={plan.lastTrackedAt}
              onTap={() => handleCardTap(plan)}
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
  createButton: {
    borderRadius: 12,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: "#3c87f7",
  },
  createLabel: {
    color: "#fff",
    fontWeight: "600",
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
