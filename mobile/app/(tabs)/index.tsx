import type { SoilReading } from "@core/soil-reading";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { useSettings } from "@/app-state/settings";
import type { DeviceState } from "@/device/controller";
import { useDevice } from "@/device/DeviceProvider";
import { advise, hasTemperature, roundLitres, steady, trouble, type Advice } from "@/domain/advice";
import { CROPS, getCrop, type Crop } from "@/domain/crops";
import { areaM2, newId, type Plot } from "@/domain/model";
import { useT } from "@/i18n/use-t";
import { Appear } from "@/ui/Appear";
import { DeviceBadge } from "@/ui/DeviceBadge";
import { Icon } from "@/ui/Icon";
import { Button, ErrorText, Notice, press, Sheet, Text } from "@/ui/kit";
import { NotFound } from "@/ui/NotFound";
import { Photo } from "@/ui/Photo";
import { ReadingRow } from "@/ui/ReadingRow";
import { Screen } from "@/ui/Screen";
import { color, font, gap, radius, TOUCH } from "@/ui/theme";

export default function MeasureScreen() {
  const { state } = useDevice();
  const { current: plot } = usePlots();
  const { t, num, cropName } = useT();
  const crop = plot ? (getCrop(plot.cropId) ?? CROPS[0]) : null;
  const reading = state.status === "live" ? state.reading : null;
  // a probe in the air or a loose wire gives numbers too, but they say nothing about the soil
  const problem = reading && trouble(reading);

  return (
    <Screen top>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: gap.m }}>
        {plot && crop ? (
          <Pressable accessibilityRole="button" onPress={() => router.navigate("/plots")} style={(s) => [{ flex: 1, minHeight: TOUCH, justifyContent: "center" }, press(s)]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: gap.xs }}>
              <Text kind="title" numberOfLines={1} style={{ flexShrink: 1 }}>{plot.name}</Text>
              <Icon name="next" size={16} weight={2.5} color={color.inkSoft} />
            </View>
            <Text kind="soft">{cropName(crop)}, {num(plot.area, 4)} {t.units[plot.unit]}</Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: gap.s }}>
            <Icon name="shanyrak" size={28} color={color.ink} />
            <Text kind="title">SoilPlus</Text>
          </View>
        )}
        <DeviceBadge />
      </View>

      {!plot && (
        <Sheet style={{ padding: 0, gap: 0 }}>
          <Photo source={require("../../assets/aul.webp")} />
          <View style={{ padding: gap.l, gap: gap.m }}>
            <Text kind="title">{t.measure.noPlot}</Text>
            <Text>{t.measure.noPlotBody}</Text>
            <Button label={t.measure.addPlot} onPress={() => router.push("/plot/edit")} />
          </View>
        </Sheet>
      )}

      {problem ? (
        <Notice title={t.measure[problem]}>
          <Text>{t.measure[`${problem}Body`]}</Text>
        </Notice>
      ) : reading ? (
        plot && crop && <Result key={[plot.id, crop.id, plot.area, plot.unit].join()} reading={reading} plot={plot} crop={crop} />
      ) : (
        <Waiting state={state} />
      )}

      {reading && !problem && <Figures reading={reading} crop={crop} />}
    </Screen>
  );
}

function Waiting({ state }: { state: DeviceState }) {
  const { find } = useDevice();
  const { t } = useT();
  const howTo = <Button kind="quiet" label={t.device.howTo} onPress={() => router.push("/device")} />;
  if (state.status === "searching")
    return (
      <Sheet>
        <Text kind="title" accessibilityLiveRegion="polite">{t.device.searching}…</Text>
        <View style={{ height: 12, borderRadius: 6, borderWidth: 1, borderColor: color.trackEdge, backgroundColor: color.track, overflow: "hidden" }}>
          <View style={{ flex: 1, width: `${state.progress * 100}%`, backgroundColor: color.leafBand }} />
        </View>
        <Text>{t.device.waitingStep}</Text>
        <Text kind="soft">{t.device.waiting}</Text>
        {howTo}
      </Sheet>
    );
  if (state.status === "connecting" || state.status === "live")
    return (
      <Sheet>
        <ActivityIndicator color={color.leaf} style={{ alignSelf: "flex-start" }} />
        {state.status === "live" ? <Text>{t.device.settling}</Text> : (
          <>
            <Text kind="title" accessibilityLiveRegion="polite">{t.device.connecting}…</Text>
            <Text>{t.device.connectingBody}</Text>
          </>
        )}
      </Sheet>
    );
  if (state.status === "lost")
    return (
      <Notice title={t.device.lost}>
        <Text>{t.device.lostBody}</Text>
        <Button label={t.device.find} onPress={find} />
      </Notice>
    );
  if (state.status === "notFound")
    return (
      <NotFound>
        <Button label={t.common.retry} onPress={find} />
        {howTo}
      </NotFound>
    );
  if (state.status === "noAnswer")
    return (
      <Notice title={t.device.noAnswerTitle}>
        <Text>{t.device.noAnswerBody}</Text>
        <Button label={t.device.find} onPress={find} />
        {howTo}
      </Notice>
    );
  return (
    <Sheet>
      <Text kind="title">{t.device.off}</Text>
      <Text>{t.measure.connectBody}</Text>
      <Button label={t.device.find} onPress={find} />
      {howTo}
    </Sheet>
  );
}

/** After this long the same bed may well be worth another record. */
const SAVED_MS = 60_000;

function Result({ reading, plot, crop }: { reading: SoilReading; plot: Plot; crop: Crop }) {
  const { store } = usePlots();
  const { t } = useT();
  const next = advise(crop, reading, areaM2(plot));
  const [shown, setShown] = useState(next);
  const advice = steady(shown, next);
  if (advice !== shown) setShown(advice);

  // What was saved, not merely that something was: a new answer is a new thing to save
  const [saved, setSaved] = useState<Advice | null>(null);
  const [status, setStatus] = useState<"ready" | "busy" | "failed">("ready");
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  async function save() {
    setStatus("busy");
    const water = advice.kind === "water" ? advice : null;
    try {
      await store.addMeasurement({ id: newId(), plotId: plot.id, at: Date.now(), cropId: crop.id, reading, litres: water?.litres ?? 0, times: water?.times ?? 0 });
      setSaved(advice);
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <Appear key={advice.kind}>
      <Sheet dark ornament>
        <Answer advice={advice} />
        {saved === advice ? (
          <Button kind="done" label={t.measure.saved} />
        ) : (
          <>
            <Button kind="onDark" label={t.measure.save} busy={status === "busy"} onPress={save} />
            <Text kind="soft" dark>{t.measure.saveHint}</Text>
          </>
        )}
        {status === "failed" && <ErrorText style={{ color: color.emberOnDark }}>{t.measure.saveFailed}</ErrorText>}
      </Sheet>
    </Appear>
  );
}

function Answer({ advice }: { advice: Advice }) {
  const { t, num } = useT();
  if (advice.kind !== "water" && advice.kind !== "enough") return null; // the screen has said it already
  const factors = (texts: typeof t.measure.factors) => advice.factors.map((f) => <Text key={f} dark style={{ color: color.emberOnDark }}>{texts[f]}</Text>);
  if (advice.kind === "enough")
    return (
      <>
        <Text kind="head" dark>{t.measure.enough}</Text>
        <Text dark>{t.measure.enoughBody}</Text>
        {factors(t.measure.factorsDry)}
        <Text kind="soft" dark>{t.measure.check(advice.checkInHours)}</Text>
      </>
    );
  const litres = roundLitres(advice.litres);
  const more = advice.times > 1;
  return (
    <>
      <View>
        <Text kind="strong" dark>{t.measure.water}</Text>
        <Text dark adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: font.black, fontSize: 68, lineHeight: 74, letterSpacing: -2, fontVariant: ["tabular-nums", "lining-nums"] }}>
          {num(litres)}
        </Text>
        <Text kind="title" dark>{t.measure.perWatering(t.units.litres(litres))}</Text>
        <Text kind="soft" dark>{t.measure.perM2(num(advice.litresPerM2, 1))}</Text>
      </View>
      {more && (
        <View style={{ backgroundColor: color.felt, borderRadius: radius, padding: gap.m }}>
          <Text kind="strong">{t.measure.plan(advice.times, advice.hoursBetween, num(roundLitres(litres * advice.times)))}</Text>
        </View>
      )}
      {factors(t.measure.factors)}
      <Text dark>{more ? t.measure.checkBefore : t.measure.checkSoaked(advice.checkInHours)}</Text>
    </>
  );
}

function Figures({ reading, crop }: { reading: SoilReading; crop: Crop | null }) {
  const { t } = useT();
  const { settings } = useSettings();
  const band = (lo: number, hi: number): [number, number] | undefined => (crop ? [lo, hi] : undefined);
  const c = crop ?? CROPS[0];
  return (
    <Sheet style={{ gap: gap.l }}>
      <ReadingRow label={t.reading.moist} value={reading.moist} unit="%" digits={0} scale={[0, 100]} band={band(c.wOptMin, c.wOptMax)} />
      <ReadingRow label={t.reading.ph} value={reading.ph} digits={2} scale={[4, 10]} band={band(c.phMin, c.phMax)} note={settings.phCorrection ? t.reading.corrected : undefined} />
      <ReadingRow label={t.reading.tds} value={reading.tdsUnsure ? null : reading.tds} missing={t.reading.noTds} unit="ppm" digits={0} scale={[0, 5000]} band={band(0, c.ecMax)} />
      <ReadingRow label={t.reading.temp} value={hasTemperature(reading) ? reading.temp : null} missing={t.reading.noTemp} unit="°C" digits={1} scale={[-10, 50]} band={band(c.tOptMin, c.tOptMax)} />
    </Sheet>
  );
}
