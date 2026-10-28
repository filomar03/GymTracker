/**
 * `weight` with up to 3 decimals (the stored precision), trailing zeros
 * trimmed: 62.5 → "62.5", 60 → "60", 0 → "0".
 */
export function formatWeight(weight: number): string {
  return String(Number(weight.toFixed(3)));
}

/** The weight typed in `text` (a decimal comma is accepted), or null unless it is a number ≥ 0. */
export function parseWeight(text: string): number | null {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(value) && value >= 0 ? value : null;
}
