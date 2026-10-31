import { createElement, type ReactNode } from "react";

/**
 * `react-native-svg` as host components that keep their props as given (design
 * D10), so tests read `strokeDasharray`, `r`, `fill` and `d` from the rendered
 * tree. The real elements turn them into native-only shapes.
 */
function host(name: string) {
  function SvgElement({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) {
    return createElement(name, props, children);
  }
  SvgElement.displayName = name;
  return SvgElement;
}

export const Circle = host("Circle");
export const G = host("G");
export const Line = host("Line");
export const Path = host("Path");
export const Rect = host("Rect");
// The renderer only lets a few host types hold strings; `Text` itself would mix these with the app's.
export const Text = host("RCTText");
export default host("Svg");
