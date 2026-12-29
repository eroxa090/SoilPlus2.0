import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useDevice } from "@/device/DeviceProvider";
import { useT } from "@/i18n/use-t";
import { Icon } from "./Icon";
import { press, Text } from "./kit";
import { color, gap, TOUCH } from "./theme";

export function DeviceBadge() {
  const { state } = useDevice();
  const { t } = useT();
  const { badge } = t.device;
  const off = [badge.off, color.inkSoft, false] as const;
  // full dot: there is a link; ring: there is none yet or no more
  const [label, tone, full] = (
    {
      live: [badge.live, color.leaf, true],
      connecting: [badge.connecting, color.amberText, false],
      searching: [badge.searching, color.amberText, false],
      lost: [badge.lost, color.emberText, false],
      idle: off,
      notFound: off,
      noAnswer: off,
    } as const
  )[state.status];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t.device.title}: ${label}`} onPress={() => router.push("/device")} style={(s) => [{ minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: gap.s }, press(s)]}>
      <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: tone, backgroundColor: full ? tone : "transparent" }} />
      <Text kind="strong">{label}</Text>
      <Icon name="next" size={16} weight={2.5} color={color.inkSoft} />
    </Pressable>
  );
}
