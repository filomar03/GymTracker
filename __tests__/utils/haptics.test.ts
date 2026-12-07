import * as Haptics from "expo-haptics";
import { Platform, Vibration } from "react-native";

import { HOLD_PULSE_MS, holdPulse } from "@/utils/haptics";

const mock = Haptics as unknown as typeof import("../../test/mocks/haptics");

describe("holdPulse", () => {
  afterEach(() => jest.restoreAllMocks());

  test("U-39: Android buzzes the vibration motor for 60 ms and calls no expo-haptics method", () => {
    jest.replaceProperty(Platform, "OS", "android");
    holdPulse();
    expect(HOLD_PULSE_MS).toBe(60);
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    expect(Vibration.vibrate).toHaveBeenCalledWith(60);
    expect(mock.impactAsync).not.toHaveBeenCalled();
    expect(mock.performAndroidHapticsAsync).not.toHaveBeenCalled();
    expect(mock.pulses()).toBe(1);
  });

  test("U-39: iOS plays a heavy impact and doesn't vibrate", () => {
    jest.replaceProperty(Platform, "OS", "ios");
    holdPulse();
    expect(mock.impactAsync).toHaveBeenCalledWith("heavy");
    expect(mock.performAndroidHapticsAsync).not.toHaveBeenCalled();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(mock.pulses()).toBe(1);
  });

  test("U-39: the alarm's repeating pattern is not counted as a pulse", () => {
    Vibration.vibrate([0, 800, 400], true);
    expect(mock.pulses()).toBe(0);
  });

  test("U-39: a device without haptics rejects, and the rejection is swallowed", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    try {
      mock.impactAsync.mockImplementationOnce(() => Promise.reject(new Error("no haptics")));
      expect(() => holdPulse()).not.toThrow();
      // Node reports an unhandled rejection after the microtasks drain.
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
