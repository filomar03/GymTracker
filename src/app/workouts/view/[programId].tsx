import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/dialog";
import { ExerciseBlock } from "@/components/exercise-block";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { getPlanDetail, reactivatePlan } from "@/services/workout";
import type { PlanDetail } from "@/services/types";

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Read-only plan view: title, a link to the parent version (when there is
 * one), the exercises in order, and a Reactivate control when the viewed
 * plan itself is archived. Any plan version, active or archived, can be
 * viewed.
 */
export default function ViewScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  const planId = Number(programId);
  // undefined until the first load; null when the plan does not exist.
  const [plan, setPlan] = useState<PlanDetail | null | undefined>(undefined);

  // Refetch on focus: a reactivation from a deeper view (reached through the
  // parent link) changes the chain, so this view must not show stale state.
  useFocusEffect(
    useCallback(() => {
      try {
        setPlan(getPlanDetail(planId));
      } catch (err) {
        showDialog("Could not load plan", errorMessage(err));
      }
    }, [planId]),
  );

  const confirmReactivate = useCallback((archived: { id: number; title: string }) => {
    showDialog(
      `Reactivate ${archived.title}?`,
      "A copy of this version becomes the active version of the plan.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reactivate",
          onPress: () => {
            try {
              reactivatePlan(archived.id);
              router.back();
            } catch (err) {
              showDialog("Could not reactivate plan", errorMessage(err));
            }
          },
        },
      ],
    );
  }, []);

  if (plan === undefined) return null;

  if (plan === null) {
    return (
      <View style={styles.message}>
        <ThemedText themeColor="textSecondary">Plan not found</ThemedText>
      </View>
    );
  }

  const { parent } = plan;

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
        {plan.archived && (
          <Pressable
            accessibilityLabel="Reactivate"
            onPress={() => confirmReactivate(plan)}
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}
          >
            <ThemedText style={styles.buttonLabel}>Reactivate</ThemedText>
          </Pressable>
        )}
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
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: "#3c87f7",
    alignItems: "center",
  },
  buttonLabel: {
    color: "#fff",
    fontWeight: "600",
  },
  list: {
    gap: Spacing.two,
  },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.three,
  },
});
