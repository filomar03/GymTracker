import { View } from "react-native";

/** `SymbolView` as a plain View that keeps its props (design D10), so a test can read a symbol's `tintColor`. */
export function SymbolView(props: Record<string, unknown>) {
  return <View {...props} />;
}
