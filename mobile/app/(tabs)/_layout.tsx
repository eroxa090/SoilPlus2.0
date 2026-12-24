import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/i18n/use-t";
import { color, font } from "@/ui/theme";

const icon = (name: keyof typeof Ionicons.glyphMap) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Ionicons name={name} size={26} color={focused ? color.ember : color.inkSoft} />;
  };

export default function TabsLayout() {
  const { t } = useT();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.ember,
        tabBarInactiveTintColor: color.inkSoft,
        tabBarStyle: { backgroundColor: color.sheet, borderTopColor: color.line, height: 66 + bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.measure, tabBarIcon: icon("water") }} />
      <Tabs.Screen name="plots" options={{ title: t.tabs.plots, tabBarIcon: icon("grid") }} />
      <Tabs.Screen name="agronomist" options={{ title: t.tabs.agronomist, tabBarIcon: icon("chatbubble-ellipses") }} />
    </Tabs>
  );
}
