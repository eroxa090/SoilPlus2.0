import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { useSettings } from "@/app-state/settings";
import { CROPS, getCrop } from "@/domain/crops";
import { LANGS } from "@/i18n/dict";
import { useT } from "@/i18n/use-t";
import { Button, Choice, Sheet, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { color } from "@/ui/theme";

export default function PlotsScreen() {
  const { plots, current } = usePlots();
  const { t, lang, num, cropName } = useT();
  const { update } = useSettings();
  return (
    <Screen top>
      <Text kind="head">{t.plots.title}</Text>
      {plots.length === 0 && (
        <Sheet>
          <Text kind="title">{t.plots.empty}</Text>
          <Text>{t.plots.emptyBody}</Text>
        </Sheet>
      )}
      {plots.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/plot/[id]", params: { id: p.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
          <Sheet style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
              <Text kind="title" style={{ flexShrink: 1 }}>{p.name}</Text>
              {p.id === current?.id && <Text kind="strong" style={{ color: color.leaf }}>{t.plots.current}</Text>}
            </View>
            <Text kind="soft">{cropName(getCrop(p.cropId) ?? CROPS[0])}, {num(p.area, 2)} {t.units[p.unit]}</Text>
          </Sheet>
        </Pressable>
      ))}
      <Button label={t.plots.add} onPress={() => router.push("/plot/edit")} />
      <Choice value={lang} onChange={(l) => update({ lang: l })} options={LANGS.map((l) => ({ value: l, label: l === "ru" ? "Русский" : "Қазақша" }))} />
    </Screen>
  );
}
