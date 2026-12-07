import { useSyncExternalStore } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing, Type, Radius, Overlay } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * Themed, tap-outside-dismissable replacement for `Alert.alert`.
 *
 * `showDialog` can be called from anywhere (callbacks, `catch` blocks, before
 * the UI mounts). Dialogs go into a module-level FIFO queue that the single
 * `<DialogHost />` (mounted in the root layout) renders one at a time. This is
 * deliberately global state: there is exactly one host.
 */

export interface DialogButton {
  text?: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
}

interface Dialog {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
}

interface DialogState {
  /** Pending dialogs; the head is the one on screen. */
  queue: Dialog[];
  /** Last dialog shown, kept so content stays rendered while the Modal fades out. */
  last: Dialog | null;
}

let state: DialogState = { queue: [], last: null };
let nextId = 1;
/** True while a button's `onPress` runs, so dialogs it opens jump the queue. */
let chaining = false;
const listeners = new Set<() => void>();

function setState(next: DialogState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

/** Same signature and button shape as `Alert.alert`; buttons default to a single OK. */
export function showDialog(title: string, message?: string, buttons?: DialogButton[]) {
  const dialog: Dialog = {
    id: nextId++,
    title,
    message,
    buttons: buttons && buttons.length > 0 ? buttons : [{ text: "OK" }],
  };
  const queue = chaining ? [dialog, ...state.queue] : [...state.queue, dialog];
  setState({ queue, last: state.last ?? dialog });
}

/**
 * A confirmation: Cancel does nothing, `confirmText` runs `onConfirm` (styled
 * red when `destructive`).
 */
export function showConfirm(
  title: string,
  message: string,
  confirmText: string,
  onConfirm: () => void,
  destructive = false,
) {
  showDialog(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: confirmText, style: destructive ? "destructive" : "default", onPress: onConfirm },
  ]);
}

/**
 * Run `action`; if it throws, show the error's message in a dialog titled
 * `title`. Returns whether `action` succeeded.
 */
export function attempt(title: string, action: () => void): boolean {
  try {
    action();
    return true;
  } catch (err) {
    showDialog(title, err instanceof Error ? err.message : String(err));
    return false;
  }
}

/**
 * Closes dialog `id`, then runs `action`, if it is still the current dialog:
 * a second quick press on a button that already closed it lands here before
 * the re-render, and must not run again or close the dialog queued after it.
 * The store is only published once, after `action`, so a dialog chained from
 * `action` replaces the current one without the Modal toggling off in between.
 */
function closeDialog(id: number, action?: () => void) {
  const [current, ...rest] = state.queue;
  if (!current || current.id !== id) return;
  state = { queue: rest, last: current };
  chaining = true;
  try {
    action?.();
  } finally {
    chaining = false;
    const head = state.queue[0];
    setState({ queue: state.queue, last: head ?? state.last });
  }
}

/** Backdrop / Android back on dialog `id`: same outcome as its cancel button, if any. */
function dismissDialog(id: number | undefined) {
  const current = state.queue[0];
  if (id === undefined || current?.id !== id) return;
  closeDialog(id, current.buttons.find((button) => button.style === "cancel")?.onPress);
}

/** Two buttons sit side by side when both labels are at most this long. */
const SHORT_LABEL = 12;

export function DialogHost() {
  const { queue, last } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const theme = useTheme();
  const dialog = queue[0] ?? last;
  // Bound to the dialog on screen, so a press landing after it closed does nothing.
  const dismiss = () => dismissDialog(queue[0]?.id);

  const horizontal =
    dialog !== null &&
    dialog.buttons.length === 2 &&
    dialog.buttons.every((button) => (button.text ?? "OK").length <= SHORT_LABEL);

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      visible={queue.length > 0}
      onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={dismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        {dialog && (
          <View
            key={dialog.id}
            style={[styles.surface, { backgroundColor: theme.backgroundElement }]}
            accessibilityRole="alert"
            accessibilityViewIsModal>
            <View style={styles.body}>
              <ThemedText style={styles.title}>{dialog.title}</ThemedText>
              {dialog.message ? (
                <ThemedText themeColor="textSecondary" style={styles.message}>
                  {dialog.message}
                </ThemedText>
              ) : null}
            </View>
            <View style={horizontal ? styles.buttonsRow : undefined}>
              {dialog.buttons.map((button, index) => {
                const text = button.text ?? "OK";
                return (
                  <Pressable
                    key={`${index}-${text}`}
                    onPress={() => closeDialog(dialog.id, button.onPress)}
                    accessibilityRole="button"
                    accessibilityLabel={text}
                    style={({ pressed }) => [
                      styles.button,
                      horizontal && styles.buttonHalf,
                      horizontal && index > 0 && {
                        borderLeftWidth: StyleSheet.hairlineWidth,
                        borderLeftColor: theme.backgroundSelected,
                      },
                      { borderTopColor: theme.backgroundSelected },
                      pressed && { backgroundColor: theme.backgroundSelected },
                    ]}>
                    <ThemedText
                      style={[
                        styles.buttonText,
                        { color: button.style === "destructive" ? theme.dialogDestructive : theme.dialogButton },
                        button.style === "cancel" && styles.buttonTextCancel,
                      ]}>
                      {text}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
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
    maxWidth: 320,
    borderRadius: Radius.medium,
    overflow: "hidden",
  },
  body: {
    padding: Spacing.three,
  },
  title: {
    ...Type.subheading,
    fontWeight: "600",
  },
  message: {
    marginTop: Spacing.one,
    ...Type.label,
  },
  buttonsRow: {
    flexDirection: "row",
  },
  button: {
    alignItems: "center",
    paddingVertical: Spacing.three - Spacing.one,
    paddingHorizontal: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  buttonHalf: {
    flex: 1,
  },
  buttonText: {
    ...Type.body,
    fontWeight: "600",
  },
  buttonTextCancel: {
    fontWeight: "400",
  },
});
