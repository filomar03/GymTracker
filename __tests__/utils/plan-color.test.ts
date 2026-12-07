import { Accent, OnPlanColor, PlanPalette } from "@/constants/theme";
import { planColor } from "@/utils/plan-color";

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** CIE L*a*b* (D65) of a hex colour. */
function lab(hex: string): number[] {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const xyz = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883,
  ];
  const [fx, fy, fz] = xyz.map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE76 colour difference: about 2.3 is just noticeable; 20 and more reads as another colour. */
function deltaE(a: string, b: string): number {
  return Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
}

const MIN_DELTA_E = 20;

describe("plan colours", () => {
  test("U-43 R-PLAN-COLOR: planColor maps a slot to the palette, cycling every 5", () => {
    expect(PlanPalette).toHaveLength(5);
    for (let slot = 0; slot < 5; slot++) expect(planColor(slot)).toBe(PlanPalette[slot]);
    expect(planColor(5)).toBe(PlanPalette[0]);
    expect(planColor(6)).toBe(PlanPalette[1]);
    expect(planColor(-1)).toBe(PlanPalette[4]);
  });

  test("U-43 R-PLAN-COLOR: the 5 colours are distinct, and none is close to Accent or to another", () => {
    expect(new Set(PlanPalette.map((hex) => hex.toLowerCase())).size).toBe(5);
    for (const hex of PlanPalette) expect(deltaE(hex, Accent)).toBeGreaterThanOrEqual(MIN_DELTA_E);
    for (const [i, a] of PlanPalette.entries()) {
      for (const b of PlanPalette.slice(i + 1)) expect(deltaE(a, b)).toBeGreaterThanOrEqual(MIN_DELTA_E);
    }
  });

  test("U-43 R-PROG-2: each keeps the dark day number readable, at a contrast of 4.5:1 or more", () => {
    for (const hex of PlanPalette) expect(contrast(hex, OnPlanColor)).toBeGreaterThanOrEqual(4.5);
  });
});
