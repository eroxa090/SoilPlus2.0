import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform } from "react-native";

/** A new answer settles into place instead of jumping. Give it a `key` that changes with the answer. */
export function Appear({ children }: { children: React.ReactNode }) {
  const [shown] = useState(() => new Animated.Value(0));
  const [still, setStill] = useState(false);
  useEffect(() => {
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => here && setStill(on), () => {});
    const run = Animated.timing(shown, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" });
    run.start();
    return () => {
      here = false;
      run.stop();
    };
  }, [shown]);
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : 8, 0] });
  return <Animated.View style={{ opacity: shown, transform: [{ translateY }] }}>{children}</Animated.View>;
}
