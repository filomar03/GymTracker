import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";

/**
 * The "+" create action for the Workouts tab app bar (rendered through the
 * tab screen's `headerRight` option). Navigates to plan creation; holds no
 * state.
 */
export function CreateButton() {
  return (
    <Pressable
      accessibilityLabel="Create plan"
      onPress={() => router.push("/workouts/create")}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => ({
        paddingRight: 12,
        opacity: pressed ? 0.6 : undefined,
      })}
    >
      <ThemedText style={styles.plus}>+</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plus: {
    fontSize: 28,
    fontWeight: "600",
  },
});
