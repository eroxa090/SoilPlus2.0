import { AlegreyaSans_500Medium, AlegreyaSans_700Bold, AlegreyaSans_800ExtraBold, useFonts } from "@expo-google-fonts/alegreya-sans";
import { getLocales } from "expo-localization";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PlotsProvider } from "@/app-state/plots";
import { loadSettings, SettingsProvider } from "@/app-state/settings";
import { openStore } from "@/data/open-store";
import type { Store } from "@/data/store";
import { DeviceProvider } from "@/device/DeviceProvider";
import type { Plot } from "@/domain/model";
import type { Settings } from "@/domain/settings";
import { DICTS } from "@/i18n/dict";
import { useT } from "@/i18n/use-t";
import { leaveForScreen, photoLeftBehind } from "@/media/photo";
import { Text } from "@/ui/kit";
import { color, font, gap } from "@/ui/theme";

void SplashScreen.preventAutoHideAsync();

type Boot = { store: Store; settings: Settings; plots: Plot[] };
const deviceLang = () => getLocales()[0]?.languageCode ?? undefined;

export default function RootLayout() {
  const [boot, setBoot] = useState<Boot | "failed" | null>(null);
  const [fontsLoaded, fontsFailed] = useFonts({ AlegreyaSans_500Medium, AlegreyaSans_700Bold, AlegreyaSans_800ExtraBold });

  useEffect(() => {
    (async () => {
      const store = await openStore();
      const [settings, plots] = await Promise.all([loadSettings(store, deviceLang()), store.plots()]);
      setBoot({ store, settings, plots });
    })().catch(() => setBoot("failed"));
  }, []);

  const ready = boot !== null && (fontsLoaded || fontsFailed !== null);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  if (boot === "failed") {
    const t = DICTS[deviceLang() === "kk" ? "kk" : "ru"];
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: gap.xxl, gap: gap.m, backgroundColor: color.paper }}>
        <Text kind="head">{t.failTitle}</Text>
        <Text>{t.failBody}</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SettingsProvider store={boot.store} initial={boot.settings}>
        <PlotsProvider store={boot.store} initial={boot.plots}>
          <DeviceProvider>
            <StatusBar style="dark" />
            <Screens />
          </DeviceProvider>
        </PlotsProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const { t } = useT();
  useEffect(() => {
    void photoLeftBehind().then((photo) => {
      if (!photo) return;
      leaveForScreen(photo);
      router.push("/photo");
    });
  }, []);
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.paper },
        headerShadowVisible: false,
        headerTintColor: color.ink,
        headerTitleStyle: { fontFamily: font.bold, fontSize: 20 },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: color.paper },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="device" options={{ title: t.device.title }} />
      <Stack.Screen name="photo" options={{ title: t.photo.title }} />
      <Stack.Screen name="plot/[id]" options={{ title: t.plots.editTitle }} />
      <Stack.Screen name="plot/edit" options={{ title: t.plots.newTitle }} />
    </Stack>
  );
}
