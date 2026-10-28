import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";

/** A secondary-coloured message centred in the screen (e.g. "Plan not found"). */
export function CenteredMessage({ text }: { text: string }) {
  return (
    <View style={styles.message}>
      <ThemedText themeColor="textSecondary">{text}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.three,
  },
});
