import type { ExerciseSettings } from "@/services/types";

/** One of an exercise's four settings. */
export type SettingKey = keyof ExerciseSettings;

/** "1 set", "3 sets". */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/**
 * Each setting's words, in the order they are shown: "3 sets", "8 reps",
 * "RIR 2", "rest 60 s" (singular for one). Shared by the plan view's
 * exercise blocks and the graphs' settings line.
 */
export function settingsParts({ sets, reps, rir, restSecs }: ExerciseSettings): { key: SettingKey; text: string }[] {
  return [
    { key: "sets", text: count(sets, "set") },
    { key: "reps", text: count(reps, "rep") },
    { key: "rir", text: `RIR ${rir}` },
    { key: "restSecs", text: `rest ${restSecs} s` },
  ];
}

/** The settings on one line: "3 sets · 8 reps · RIR 2 · rest 60 s". */
export function settingsText(settings: ExerciseSettings): string {
  return settingsParts(settings)
    .map((part) => part.text)
    .join(" · ");
}
