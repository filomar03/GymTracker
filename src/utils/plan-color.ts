import { PlanPalette } from "@/constants/theme";

/**
 * The colour of a plan chain with colour slot `slot` (R-PLAN-COLOR): the
 * palette cycles, so slots a palette length (5) apart share a colour.
 */
export function planColor(slot: number): string {
  const size = PlanPalette.length;
  return PlanPalette[((slot % size) + size) % size];
}
