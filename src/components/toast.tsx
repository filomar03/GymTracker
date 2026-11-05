import { useContext, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Spacing, Type, Radius } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * A brief message over the screen that blocks nothing and goes away by itself.
 *
 * `showToast` can be called from anywhere; the single `<ToastHost />` (mounted
 * in the root layout) renders the current one. It sits at the top, where an
 * open keyboard cannot cover it. Like the dialogs, this is deliberately global
 * state: there is exactly one host.
 */

const VISIBLE_MS = 3000;

let current: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function publish(next: string | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return current;
}

/** Removes the toast on screen, if any. */
export function hideToast() {
  clearTimeout(timer);
  publish(null);
}

/** Shows `message` for a few seconds, replacing a toast already on screen. */
export function showToast(message: string) {
  clearTimeout(timer);
  timer = setTimeout(hideToast, VISIBLE_MS);
  publish(message);
}

export function ToastHost() {
  const message = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const theme = useTheme();
  // The context, not the hook: the host also renders outside a provider.
  const insets = useContext(SafeAreaInsetsContext);

  if (message === null) return null;

  return (
    <View
      testID="toast"
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.container, { top: (insets?.top ?? 0) + Spacing.two }]}>
      <View style={[styles.surface, { backgroundColor: theme.backgroundSelected }]}>
        <ThemedText style={styles.message}>{message}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: Spacing.three,
    right: Spacing.three,
    alignItems: "center",
  },
  surface: {
    maxWidth: 320,
    borderRadius: Radius.medium,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  message: {
    ...Type.label,
    textAlign: "center",
  },
});
