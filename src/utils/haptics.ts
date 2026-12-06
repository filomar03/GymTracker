import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * The short pulse that confirms a hold took effect. Android plays the system
 * long-press feel (no vibrator use); elsewhere a medium impact. Fire and
 * forget: a device without haptics rejects, and the hold still counts.
 */
export function holdPulse(): void {
  const pulse =
    Platform.OS === "android"
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  pulse.catch(() => {});
}
