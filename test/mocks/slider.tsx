import { View } from "react-native";

/**
 * Stands in for the native slider (design D10): a host View that keeps every
 * prop. Tests read `minimumValue`, `maximumValue`, `value` and `step`, and fire
 * `valueChange` and `slidingComplete`.
 */
export default function Slider(props: Record<string, unknown>) {
  return <View accessible accessibilityRole="adjustable" {...props} />;
}
