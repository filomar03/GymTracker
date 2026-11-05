import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Overlay, Radius, Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface PickerModalProps {
  title: string;
  children: ReactNode;
  /** Cancel, the backdrop and the system back all call this: nothing is picked. */
  onCancel: () => void;
  /** Done: the host reads what was picked. */
  onDone: () => void;
}

/**
 * The shell of the date and time pickers: a dialog-style surface over a dimmed
 * backdrop with Cancel and Done buttons. It is mounted by its host only while
 * open, so its content starts from the host's value each time.
 */
export function PickerModal({ title, children, onCancel, onDone }: PickerModalProps) {
  const theme = useTheme();
  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        <View
          style={[styles.surface, { backgroundColor: theme.backgroundElement }]}
          accessibilityViewIsModal
        >
          <View style={styles.body}>
            <ThemedText style={styles.title}>{title}</ThemedText>
            {children}
          </View>
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.button,
                { borderTopColor: theme.border },
                pressed && { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <ThemedText style={[styles.buttonText, { color: theme.dialogButton }]}>Cancel</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={onDone}
              style={({ pressed }) => [
                styles.button,
                { borderTopColor: theme.border, borderLeftColor: theme.border, borderLeftWidth: StyleSheet.hairlineWidth },
                pressed && { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <ThemedText style={[styles.buttonText, styles.done, { color: theme.dialogButton }]}>Done</ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.four,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Overlay,
  },
  surface: {
    width: "100%",
    maxWidth: 360,
    borderRadius: Radius.medium,
    overflow: "hidden",
  },
  body: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  title: {
    ...Type.subheading,
  },
  buttons: {
    flexDirection: "row",
  },
  button: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.three - Spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  buttonText: {
    ...Type.body,
  },
  done: {
    fontWeight: "600",
  },
});
