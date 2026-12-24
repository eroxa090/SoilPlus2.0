import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useDevice } from "@/device/DeviceProvider";
import { useT } from "@/i18n/use-t";
import { Text } from "./kit";
import { color, TOUCH } from "./theme";

export function DeviceBadge() {
  const { state } = useDevice();
  const { t } = useT();
  const [label, dot] = (
    {
      live: [t.device.live, color.leaf],
      connecting: [t.device.connecting, "#BD8425"],
      searching: [t.device.searching, "#BD8425"],
      lost: [t.device.lost, color.ember],
      idle: [t.device.off, color.inkSoft],
      notFound: [t.device.off, color.inkSoft],
    } as const
  )[state.status];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t.device.title}: ${label}`} onPress={() => router.push("/device")} style={{ minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: dot }} />
      <Text kind="strong">{label}</Text>
    </Pressable>
  );
}
