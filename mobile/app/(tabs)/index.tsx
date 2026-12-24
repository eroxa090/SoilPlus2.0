import type { SoilReading } from "@core/soil-reading";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { useDevice } from "@/device/DeviceProvider";
import { advise, hasTemperature, isFromSoil, roundLitres, type Advice } from "@/domain/advice";
import { CROPS, getCrop, type Crop } from "@/domain/crops";
import { areaM2, newId, type Plot } from "@/domain/model";
import { useT } from "@/i18n/use-t";
import { DeviceBadge } from "@/ui/DeviceBadge";
import { Button, Sheet, Text } from "@/ui/kit";
import { ReadingRow } from "@/ui/ReadingRow";
import { Screen } from "@/ui/Screen";
import { color, font, TOUCH } from "@/ui/theme";

export default function MeasureScreen() {
  const { state, find } = useDevice();
  const { current: plot } = usePlots();
  const { t, num, cropName } = useT();
  const crop = plot ? (getCrop(plot.cropId) ?? CROPS[0]) : null;
  const reading = state.status === "live" ? state.reading : null;

  return (
    <Screen top>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate("/plots")} style={{ flexShrink: 1, minHeight: TOUCH, justifyContent: "center" }}>
          <Text kind="title" numberOfLines={1}>{plot?.name ?? "SoilPlus"}</Text>
          {plot && crop && <Text kind="soft">{cropName(crop)}, {num(plot.area, 2)} {t.units[plot.unit]}</Text>}
        </Pressable>
        <DeviceBadge />
      </View>

      {!plot && (
        <Sheet>
          <Text kind="title">{t.measure.noPlot}</Text>
          <Text>{t.measure.noPlotBody}</Text>
          <Button label={t.measure.addPlot} onPress={() => router.push("/plot/edit")} />
        </Sheet>
      )}

      {reading && plot && crop ? (
        <Result reading={reading} plot={plot} crop={crop} />
      ) : (
        <Sheet dark style={{ minHeight: 220, justifyContent: "center" }}>
          <Waiting status={state.status} progress={state.status === "searching" ? state.progress : 0} settled={reading !== null} find={find} />
        </Sheet>
      )}

      {/* a probe in the air or a loose wire gives numbers too, but they say nothing about the soil */}
      {reading && isFromSoil(reading) && <Figures reading={reading} crop={crop ?? CROPS[0]} />}
    </Screen>
  );
}

function Waiting({ status, progress, settled, find }: { status: ReturnType<typeof useDevice>["state"]["status"]; progress: number; settled: boolean; find(): void }) {
  const { t } = useT();
  if (status === "searching")
    return (
      <>
        <Text kind="title" dark accessibilityLiveRegion="polite">{t.device.searching}…</Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(251,244,230,0.2)" }}>
          <View style={{ height: 8, borderRadius: 4, width: `${progress * 100}%`, backgroundColor: color.felt }} />
        </View>
        <Text kind="soft" dark>{t.device.waiting}</Text>
      </>
    );
  if (status === "connecting")
    return (
      <>
        <Text kind="title" dark accessibilityLiveRegion="polite">{t.device.connecting}…</Text>
        <Text kind="soft" dark>{t.device.connectingBody}</Text>
      </>
    );
  if (status === "live")
    return settled ? <Text dark>{t.measure.noPlotBody}</Text> : (
      <>
        <ActivityIndicator color={color.felt} style={{ alignSelf: "flex-start" }} />
        <Text dark>{t.device.settling}</Text>
      </>
    );
  if (status === "lost")
    return (
      <>
        <Text kind="title" dark accessibilityLiveRegion="polite">{t.device.lost}</Text>
        <Text dark>{t.device.lostBody}</Text>
        <Button kind="onDark" label={t.device.find} onPress={find} />
      </>
    );
  if (status === "notFound")
    return (
      <>
        <Text kind="title" dark accessibilityLiveRegion="polite">{t.device.notFoundTitle}</Text>
        {t.device.checks.map((c) => <Text key={c} dark>• {c}</Text>)}
        <Button kind="onDark" label={t.common.retry} onPress={find} />
      </>
    );
  return (
    <>
      <Text kind="title" dark>{t.device.off}</Text>
      <Text dark>{t.measure.connectBody}</Text>
      <Button kind="onDark" label={t.device.find} onPress={find} />
    </>
  );
}

function Result({ reading, plot, crop }: { reading: SoilReading; plot: Plot; crop: Crop }) {
  const { store } = usePlots();
  const { t } = useT();
  const [saved, setSaved] = useState<"no" | "busy" | "yes" | "failed">("no");
  const advice = advise(crop, reading, areaM2(plot));

  useEffect(() => {
    if (saved !== "yes") return;
    const timer = setTimeout(() => setSaved("no"), 2500);
    return () => clearTimeout(timer);
  }, [saved]);

  async function save() {
    setSaved("busy");
    try {
      await store.addMeasurement({ id: newId(), plotId: plot.id, at: Date.now(), cropId: crop.id, reading, litres: advice.kind === "water" ? advice.litres : 0 });
      setSaved("yes");
    } catch {
      setSaved("failed");
    }
  }

  return (
    <Sheet dark>
      <Answer advice={advice} />
      {(advice.kind === "water" || advice.kind === "enough") && (
        <>
          <Button kind="onDark" label={saved === "yes" ? t.measure.saved : t.measure.save} busy={saved === "busy"} disabled={saved === "yes"} onPress={save} />
          {saved === "failed" && <Text dark accessibilityLiveRegion="assertive" style={{ color: color.emberOnDark }}>{t.measure.saveFailed}</Text>}
        </>
      )}
    </Sheet>
  );
}

function Answer({ advice }: { advice: Advice }) {
  const { t, num } = useT();
  if (advice.kind === "notInSoil" || advice.kind === "fault")
    return (
      <>
        <Text kind="head" dark accessibilityLiveRegion="polite">{t.measure[advice.kind]}</Text>
        <Text dark>{t.measure[`${advice.kind}Body`]}</Text>
      </>
    );
  const watering = advice.kind === "water";
  const factors = watering ? t.measure.factors : t.measure.factorsDry;
  return (
    <>
      {watering ? (
        <View>
          <Text kind="strong" dark>{t.measure.water}</Text>
          <Text dark adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: font.black, fontSize: 68, lineHeight: 74, letterSpacing: -2, fontVariant: ["tabular-nums", "lining-nums"] }}>
            {num(roundLitres(advice.litres))}
          </Text>
          <Text kind="title" dark>{t.units.litres}</Text>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text kind="head" dark>{t.measure.enough}</Text>
          <Text dark>{t.measure.enoughBody}</Text>
        </View>
      )}
      <View style={{ gap: 4 }}>
        {watering && <Text kind="soft" dark>{t.measure.perM2(num(advice.litresPerM2, 1))}</Text>}
        {watering && advice.times > 1 && <Text kind="strong" dark>{t.measure.times(advice.times, advice.hoursBetween)}</Text>}
        {advice.factors.map((f) => <Text key={f} dark style={{ color: color.emberOnDark }}>{factors[f]}</Text>)}
        <Text kind="soft" dark>{t.measure.check(advice.checkInHours)}</Text>
      </View>
    </>
  );
}

function Figures({ reading, crop }: { reading: SoilReading; crop: Crop }) {
  const { t } = useT();
  return (
    <Sheet style={{ gap: 18 }}>
      <ReadingRow label={t.reading.moist} value={reading.moist} unit="%" digits={0} band={[crop.wOptMin, crop.wOptMax]} />
      <ReadingRow label={t.reading.ph} value={reading.ph} digits={2} band={[crop.phMin, crop.phMax]} />
      <ReadingRow label={t.reading.tds} value={reading.tds} unit="ppm" digits={0} band={[0, crop.ecMax]} />
      <ReadingRow label={t.reading.temp} value={hasTemperature(reading) ? reading.temp : null} unit="°C" digits={1} band={[crop.tOptMin, crop.tOptMax]} />
    </Sheet>
  );
}
