/**
 * Pure geometry of the progress graph: tooltip and date-label placement and
 * the series paths. Plain numbers in, plain numbers out; `ProgressGraph` only
 * renders the results.
 */

/** The rectangle in which points can be plotted. */
export interface PlotArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A horizontal span, left end first. */
type Span = [number, number];

/** One tooltip box; a pair is stacked `stack` px apart, `gap` px from the dot. */
export const TOOLTIP = { width: 76, height: 30, stack: 4, gap: 3 };
/** A session's points closer than this (px) get their two tooltips stacked. */
const BOTH_WITHIN = 24;
/**
 * Estimated width (px) of a date label ("28 Jun"): `react-native-svg` cannot
 * measure text, so it is a generous constant.
 */
const DATE_LABEL_WIDTH = 56;

/**
 * Top-left corner of a block of `count` stacked tooltips for the dots at `cx`
 * spanning `topY`..`bottomY` (one dot: both equal), with radius `r`. The block
 * is centred on `cx` and goes right above the dots, or right below them when
 * `preferBelow`; if that side does not fit it takes the other, and if neither
 * fits it is pinned to the edge of the side with more room (covering the
 * dots). It never leaves `area`, horizontally or vertically.
 */
export function placeTooltips(
  cx: number,
  topY: number,
  bottomY: number,
  r: number,
  count: number,
  preferBelow: boolean,
  area: PlotArea,
) {
  const w = TOOLTIP.width;
  const h = count * TOOLTIP.height + (count - 1) * TOOLTIP.stack;
  const left = Math.max(area.left, Math.min(cx - w / 2, area.right - w));
  const above = topY - r - TOOLTIP.gap - h;
  const below = bottomY + r + TOOLTIP.gap;
  const fits = (t: number) => t >= area.top && t + h <= area.bottom;
  const fit = (preferBelow ? [below, above] : [above, below]).find(fits);
  const top = fit ?? (above - area.top >= area.bottom - (below + h) ? area.top : area.bottom - h);
  // A plot shorter than the block keeps it pinned to the top.
  return { left, top: Math.max(area.top, Math.min(top, area.bottom - h)), height: h };
}

/**
 * Where a session's two tooltip boxes go, for its dots of radius `r` at `cx`:
 * the shared left edge and the tops, Heaviest (at `redY`) then Average (at
 * `blueY`). Each is placed as a lone dot's tooltip would be, unless the points
 * are too close, or the boxes would overlap or cover the other dot: then one
 * stacked pair. All share `left`, so only the vertical spans matter.
 */
export function tooltipLayout(cx: number, redY: number, blueY: number, r: number, area: PlotArea) {
  const pair = placeTooltips(cx, redY, blueY, r, 2, false, area);
  const heaviest = placeTooltips(cx, redY, redY, r, 1, false, area);
  const average = placeTooltips(cx, blueY, blueY, r, 1, true, area);
  const apart =
    blueY - redY >= BOTH_WITHIN &&
    heaviest.top + TOOLTIP.height <= Math.min(average.top, blueY - r) &&
    average.top >= redY + r;
  return {
    left: pair.left,
    tops: apart ? [heaviest.top, average.top] : [pair.top, pair.top + TOOLTIP.height + TOOLTIP.stack],
  };
}

/** True when the horizontal spans `[a0, a1]` and `[b0, b1]` intersect. */
export const overlaps = ([a0, a1]: Span, [b0, b1]: Span) => a0 < b1 && b0 < a1;

/**
 * The selected session's date at `x`: centred under it but kept inside the
 * plot area's width, and whether the edge labels stay visible beside it. The
 * first edge label starts at `firstX` and the last one ends at `lastX`.
 */
export function dateLabelLayout(x: number, firstX: number, lastX: number, area: PlotArea) {
  const half = DATE_LABEL_WIDTH / 2;
  const center = Math.max(area.left + half, Math.min(x, area.right - half));
  const span: Span = [center - half, center + half];
  return {
    center,
    showFirst: !overlaps([firstX, firstX + DATE_LABEL_WIDTH], span),
    showLast: !overlaps([lastX - DATE_LABEL_WIDTH, lastX], span),
  };
}

/**
 * Path data of one series through `xy` (oldest first): `solid` holds the
 * segments whose two ends are `own`, `dotted` the others, and consecutive
 * segments of the same kind share one subpath. Either may be empty.
 */
export function seriesPaths(xy: [number, number][], own: boolean[]) {
  const d = { solid: "", dotted: "" };
  let last: keyof typeof d | null = null;
  for (let i = 1; i < xy.length; i++) {
    const kind = own[i - 1] && own[i] ? "solid" : "dotted";
    if (kind !== last) d[kind] += `M${xy[i - 1][0]},${xy[i - 1][1]}`;
    d[kind] += `L${xy[i][0]},${xy[i][1]}`;
    last = kind;
  }
  return d;
}
