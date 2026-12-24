import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { hasTemperature, roundLitres } from "@/domain/advice";
import { CROPS, getCrop } from "@/domain/crops";
import type { Measurement } from "@/domain/model";
import { formatDate } from "@/i18n/format";
import { useT } from "@/i18n/use-t";
import { Button, Sheet, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { color } from "@/ui/theme";

export default function PlotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store, plots, current, choose } = usePlots();
  const { t, num, cropName } = useT();
  const [history, setHistory] = useState<Measurement[] | "failed" | null>(null);
  const plot = plots.find((p) => p.id === id);

  useFocusEffect(
    useCallback(() => {
      let here = true;
      store.measurements(id).then((m) => here && setHistory(m), () => here && setHistory("failed"));
      return () => void (here = false);
    }, [store, id]),
  );

  if (!plot) return <Screen><Text kind="title">{t.plots.notFound}</Text></Screen>;
  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text kind="head">{plot.name}</Text>
        <Text kind="soft">{cropName(getCrop(plot.cropId) ?? CROPS[0])}, {num(plot.area, 2)} {t.units[plot.unit]}</Text>
      </View>
      {plot.id !== current?.id && (
        <Button
          label={t.plots.choose}
          onPress={() => {
            choose(plot.id);
            router.dismissTo("/");
          }}
        />
      )}
      <Button kind="quiet" label={t.plots.edit} onPress={() => router.push({ pathname: "/plot/edit", params: { id: plot.id } })} />

      <Text kind="title">{t.plots.history}</Text>
      {history === "failed" && <Text accessibilityLiveRegion="polite" style={{ color: color.ember }}>{t.plots.historyFailed}</Text>}
      {history?.length === 0 && <Text kind="soft">{t.plots.noHistory}</Text>}
      {history !== "failed" && history?.map((m) => (
        <Sheet key={m.id} style={{ gap: 4 }}>
          <Text kind="soft">{formatDate(m.at)}, {cropName(getCrop(m.cropId) ?? CROPS[0])}</Text>
          <Text kind="title">{m.litres > 0 ? `${num(roundLitres(m.litres))} ${t.units.l}` : t.plots.noWater}</Text>
          <Text>
            {num(m.reading.moist)}% · pH {num(m.reading.ph, 2)} · {num(m.reading.tds)} ppm{hasTemperature(m.reading) ? ` · ${num(m.reading.temp, 1)} °C` : ""}
          </Text>
        </Sheet>
      ))}
    </Screen>
  );
}
