/**
 * `weight` with up to 3 decimals (the stored precision), trailing zeros
 * trimmed: 62.5 → "62.5", 60 → "60", 0 → "0".
 */
export function formatWeight(weight: number): string {
  return String(Number(weight.toFixed(3)));
}
