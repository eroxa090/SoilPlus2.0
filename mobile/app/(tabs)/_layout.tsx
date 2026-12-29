import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/i18n/use-t";
import { Icon, type IconName } from "@/ui/Icon";
import { color, font } from "@/ui/theme";

const icon = (name: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={name} size={28} weight={focused ? 2.6 : 2} color={focused ? color.emberText : color.inkSoft} />;
  };

export default function TabsLayout() {
  const { t } = useT();
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: color.emberText,
        tabBarInactiveTintColor: color.inkSoft,
        // the words grow with the phone's font size, so the bar has to as well
        tabBarStyle: { backgroundColor: color.sheet, borderTopColor: color.edge, height: 48 + 20 * Math.max(1, fontScale) + bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.measure, tabBarIcon: icon("drop") }} />
      <Tabs.Screen name="plots" options={{ title: t.tabs.plots, tabBarIcon: icon("bed") }} />
      <Tabs.Screen name="agronomist" options={{ title: t.tabs.agronomist, tabBarIcon: icon("advice") }} />
    </Tabs>
  );
}
