import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { hasTemperature, roundLitres } from "@/domain/advice";
import { CROPS, getCrop } from "@/domain/crops";
import type { Measurement } from "@/domain/model";
import { formatDate } from "@/i18n/format";
import { useT } from "@/i18n/use-t";
import { confirm } from "@/ui/confirm";
import { Button, ErrorText, press, Sheet, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { color, gap, TOUCH } from "@/ui/theme";

export default function PlotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store, plots, current, choose } = usePlots();
  const { t, num, cropName } = useT();
  const [history, setHistory] = useState<Measurement[] | "failed" | null>(null);
  const [failed, setFailed] = useState(false);
  const plot = plots.find((p) => p.id === id);

  useFocusEffect(
    useCallback(() => {
      let here = true;
      store.measurements(id).then((m) => here && setHistory(m), () => here && setHistory("failed"));
      return () => void (here = false);
    }, [store, id]),
  );

  async function drop(m: Measurement) {
    setFailed(false);
    try {
      await store.deleteMeasurement(m.id);
      setHistory((now) => (Array.isArray(now) ? now.filter((x) => x.id !== m.id) : now));
    } catch {
      setFailed(true);
    }
  }

  if (!plot)
    return (
      <Screen>
        <Text kind="title">{t.plots.notFound}</Text>
        <Button label={t.plots.toPlots} onPress={() => router.replace("/plots")} />
      </Screen>
    );
  return (
    <Screen>
      <View style={{ gap: gap.xs }}>
        <Text kind="head">{plot.name}</Text>
        <Text kind="soft">{cropName(getCrop(plot.cropId) ?? CROPS[0])}, {num(plot.area, 4)} {t.units[plot.unit]}</Text>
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
      {history === "failed" && <ErrorText>{t.plots.historyFailed}</ErrorText>}
      {failed && <ErrorText>{t.plots.removeFailed}</ErrorText>}
      {history?.length === 0 && <Text kind="soft">{t.plots.noHistory}</Text>}
      {history !== "failed" && history?.map((m) => (
        <Sheet key={m.id} style={{ gap: gap.xs, paddingBottom: 0 }}>
          <Text kind="soft">{formatDate(m.at)}, {cropName(getCrop(m.cropId) ?? CROPS[0])}</Text>
          <Text kind="title">{m.litres > 0 ? `${num(roundLitres(m.litres))} ${t.units.l}` : t.plots.noWater}</Text>
          {m.litres > 0 && <Text kind="strong">{t.plots.waterings(m.times)}</Text>}
          <Text>
            {num(m.reading.moist)}% · pH {num(m.reading.ph, 2)} {m.reading.tdsUnsure ? "" : `· ${num(m.reading.tds)} ppm`}{hasTemperature(m.reading) ? ` · ${num(m.reading.temp, 1)} °C` : ""}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.common.remove}: ${formatDate(m.at)}`} onPress={() => confirm(t.plots.removeOneQ, t.common.remove, t.common.cancel, () => void drop(m))} style={(s) => [{ alignSelf: "flex-start", minHeight: TOUCH, minWidth: TOUCH, justifyContent: "center" }, press(s)]}>
            <Text kind="strong" style={{ color: color.emberText }}>{t.common.remove}</Text>
          </Pressable>
        </Sheet>
      ))}
    </Screen>
  );
}
