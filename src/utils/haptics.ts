import * as Haptics from "expo-haptics";
import { Platform, Vibration } from "react-native";

/** Length (ms) of the Android hold pulse: a short buzz at the motor's default strength. */
export const HOLD_PULSE_MS = 60;

/**
 * The firm pulse that confirms a hold was recognised. Android buzzes the
 * vibration motor for {@link HOLD_PULSE_MS} at its default amplitude (as
 * strong as a notification, unlike the soft system haptics); elsewhere a
 * heavy impact. Fire and forget: a device without haptics rejects (iOS) or
 * ignores it (Android), and the hold still counts.
 */
export function holdPulse(): void {
  if (Platform.OS === "android") {
    Vibration.vibrate(HOLD_PULSE_MS);
    return;
  }
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
}
