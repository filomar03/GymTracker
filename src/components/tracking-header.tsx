import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { formatDuration } from "@/utils/date";

/** How often the elapsed figure is refreshed. */
const CLOCK_MS = 1000;

/**
 * The tracking screen's title with the time elapsed since the session started
 * (whole minutes, at least 1, like a recorded duration). Its clock lives here,
 * so only the header re-renders each second; the figure comes from `Date.now()`
 * and so is right again after the app was in the background.
 */
export function TrackingHeader({ title, startedAt }: { title: string; startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(id);
  }, []);

  const elapsed = Number.isFinite(Date.parse(startedAt)) ? formatDuration((now - Date.parse(startedAt)) / 1000) : null;

  return (
    <View style={styles.row}>
      <ThemedText type="title" style={styles.title}>
        {title}
      </ThemedText>
      {elapsed && (
        <ThemedText themeColor="textSecondary" accessibilityLabel={`Elapsed ${elapsed}`}>
          {elapsed}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  title: {
    flexShrink: 1,
  },
});
