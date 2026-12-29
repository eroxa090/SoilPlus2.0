import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { useSettings } from "@/app-state/settings";
import { CROPS, getCrop } from "@/domain/crops";
import { LANGS } from "@/i18n/dict";
import { useT } from "@/i18n/use-t";
import { Icon } from "@/ui/Icon";
import { Button, Choice, press, Sheet, Text } from "@/ui/kit";
import { Photo } from "@/ui/Photo";
import { Screen } from "@/ui/Screen";
import { color, gap } from "@/ui/theme";

export default function PlotsScreen() {
  const { plots, current } = usePlots();
  const { t, lang, num, cropName } = useT();
  const { update } = useSettings();
  return (
    <Screen top>
      <Text kind="head">{t.plots.title}</Text>
      {plots.length === 0 && (
        <Sheet style={{ padding: 0, gap: 0 }}>
          <Photo source={require("../../assets/probe.webp")} />
          <View style={{ padding: gap.l, gap: gap.s }}>
            <Text kind="title">{t.plots.empty}</Text>
            <Text>{t.plots.emptyBody}</Text>
          </View>
        </Sheet>
      )}
      {plots.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/plot/[id]", params: { id: p.id } })} style={press}>
          <Sheet style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1, gap: gap.xs }}>
              <Text kind="title" numberOfLines={2}>{p.name}</Text>
              <Text kind="soft">{cropName(getCrop(p.cropId) ?? CROPS[0])}, {num(p.area, 4)} {t.units[p.unit]}</Text>
              {p.id === current?.id && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: gap.xs }}>
                  <Icon name="check" size={18} weight={3} color={color.leaf} />
                  <Text kind="strong" style={{ color: color.leaf }}>{t.plots.current}</Text>
                </View>
              )}
            </View>
            <Icon name="next" color={color.inkSoft} />
          </Sheet>
        </Pressable>
      ))}
      <Button label={t.plots.add} onPress={() => router.push("/plot/edit")} />
      <Choice value={lang} onChange={(l) => void update({ lang: l })} options={LANGS.map((l) => ({ value: l, label: l === "ru" ? "Русский" : "Қазақша" }))} />
    </Screen>
  );
}
