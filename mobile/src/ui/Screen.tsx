import type { Ref } from "react";
import { ScrollView, type ScrollViewInstance, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, gap } from "./theme";

/** `top` is for screens without a header bar of their own. */
export function Screen({ top = false, contentContainerStyle, ...rest }: ScrollViewProps & { top?: boolean; ref?: Ref<ScrollViewInstance> }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      {...rest}
      style={{ flex: 1, backgroundColor: color.paper }}
      contentContainerStyle={[{ padding: gap.l, paddingTop: gap.l + (top ? insets.top : 0), paddingBottom: gap.xxl + (top ? 0 : insets.bottom), gap: gap.l, width: "100%", maxWidth: 640, alignSelf: "center" }, contentContainerStyle]}
    />
  );
}
