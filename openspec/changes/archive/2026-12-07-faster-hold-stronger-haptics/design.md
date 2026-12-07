# Design

## Context

- `RESET_HOLD_MS = 1000` in `src/components/rest-timer.tsx` is the `delayLongPress` of the running badge (reset), of Skip (skip with 0 reps) and of the last finished badge (un-record). Plan cards and the Resume card use their own 400 ms and are out of scope.
- `holdPulse()` (`src/utils/haptics.ts`) calls `performAndroidHapticsAsync(AndroidHaptics.Long_Press)` on Android and `impactAsync(Medium)` elsewhere. On the emulator the Android call played `Prebaked=HEAVY_CLICK` for 30 ms (DV-09). Its strength is set by the system and the device, and on the user's phone it is barely felt.
- In expo-haptics 58 every `impactAsync` style on Android is a short `VibrationEffect` waveform at amplitude 30–70 out of 255 (Heavy: 60 ms at 70), which is weaker than the device's default amplitude.
- React Native's `Vibration.vibrate(ms)` drives the motor at the device's default amplitude, the strength of a notification buzz. The app already uses it for the alarm (R-TRK-11), and `android.permission.VIBRATE` is declared.

## Goals / Non-Goals

**Goals:**
- A hold that feels as quick as Android's own long press.
- A confirmation the user clearly feels through a pocket or a sweaty grip.

**Non-Goals:**
- A setting for the duration or the strength.
- Changing when a hold acts (on release vs at the threshold): that is `fix-press-after-hold`.
- The hold duration of plan cards and the Resume card.

## Decisions

1. **500 ms for every rest-timer hold.** Android's `ViewConfiguration` long-press timeout is 400–500 ms, so 500 ms matches what users expect, while staying longer than a deliberate tap. One constant keeps the three holds identical. Alternative: 400 ms like the plan cards. Rejected: these holds change recorded data with no undo dialog, so they stay a little more deliberate than opening a menu.
2. **Android: `Vibration.vibrate(HOLD_PULSE_MS)` with `HOLD_PULSE_MS = 60`.** A one-shot at the default amplitude is clearly felt and costs nothing new. Alternatives:
   - Another `AndroidHaptics` constant (`Confirm`, `Reject`). Rejected: strength is still device-defined and often as soft as `Long_Press`.
   - `impactAsync(Heavy)`. Rejected: 70/255 amplitude, weaker than the default.
   - A custom `VibrationEffect` at amplitude 255. Rejected: needs native code; the default amplitude is enough.
3. **iOS: `impactAsync(Heavy)`.** The Taptic Engine's heavy impact is the firmest single tap iOS offers to apps.
4. **Fire and forget stays.** A rejected iOS promise is swallowed as today; `Vibration.vibrate` doesn't throw on a device without a motor. The pulse still comes from the hook, only for an allowed hold (unchanged behaviour).
5. **Spec wording: the pulse marks the hold being recognised.** Today the hold acts at the threshold, so "recognised" and "takes effect" are the same moment and nothing changes in behaviour. The wording lets `fix-press-after-hold` move the action to the finger's release without rewriting these requirements again. "Not allowed" replaces "does not un-record" for the same reason; a write that fails after an allowed hold alerts and reloads as before.

## Risks / Trade-offs

- [A 60 ms buzz feels harsher than a system haptic] → It's what the user asked for. The device check (DV-09) confirms it on the phone; the constant is easy to tune.
- [Vibrator use is discouraged for UI feedback in the SDK docs] → The docs aim at subtle UI ticks; here the feedback must be noticed mid-workout, like the alarm.
- [A shorter hold makes an accidental un-record more likely] → 500 ms is still deliberate, the pulse signals it, and an un-recorded set keeps its values, so tapping Skip restores it.
