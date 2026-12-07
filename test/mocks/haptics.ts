import { Vibration } from "react-native";

/**
 * `expo-haptics` as spies (design D10): tests read which pulse was asked for.
 * Each call resolves, unless a test makes it reject.
 */
export enum ImpactFeedbackStyle {
  Light = "light",
  Medium = "medium",
  Heavy = "heavy",
  Rigid = "rigid",
  Soft = "soft",
}

export enum AndroidHaptics {
  Long_Press = "long-press",
}

export const impactAsync = jest.fn((_style?: ImpactFeedbackStyle) => Promise.resolve());
export const performAndroidHapticsAsync = jest.fn((_type: AndroidHaptics) => Promise.resolve());

/**
 * Every pulse asked for so far, whichever platform call made it: an
 * expo-haptics call, or a one-shot `Vibration.vibrate(ms)` (Android's hold
 * pulse; the alarm's repeating pattern is an array and doesn't count).
 */
export function pulses(): number {
  const buzzes = (Vibration.vibrate as jest.Mock).mock.calls.filter(([pattern]) => typeof pattern === "number").length;
  return impactAsync.mock.calls.length + performAndroidHapticsAsync.mock.calls.length + buzzes;
}

export function resetHaptics(): void {
  impactAsync.mockClear();
  performAndroidHapticsAsync.mockClear();
}
