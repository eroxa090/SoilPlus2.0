import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { usePlots } from "@/app-state/plots";
import { CROPS } from "@/domain/crops";
import { areaM2, MIN_AREA_M2, newId, parseArea, type AreaUnit } from "@/domain/model";
import { useT } from "@/i18n/use-t";
import { confirm } from "@/ui/confirm";
import { Button, Choice, ErrorText, Field, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { gap } from "@/ui/theme";

export default function EditPlotScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { plots, save, remove, choose } = usePlots();
  const { t, cropName } = useT();
  const old = plots.find((p) => p.id === id);
  const [name, setName] = useState(old?.name ?? "");
  const [cropId, setCropId] = useState(old?.cropId ?? CROPS[0].id);
  const [areaText, setAreaText] = useState(old ? String(old.area).replace(".", ",") : "");
  const [unit, setUnit] = useState<AreaUnit>(old?.unit ?? "sot");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const typed = parseArea(areaText);
  const area = typed !== null && areaM2({ area: typed, unit }) >= MIN_AREA_M2 ? typed : null;
  /** Opened by a link there is no screen behind this one. */
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/plots"));

  async function run(work: () => Promise<void>, then: () => void) {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      then();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  function submit() {
    setTried(true);
    if (!name.trim() || area === null) return;
    const plot = { id: old?.id ?? newId(), name: name.trim(), cropId, area, unit, createdAt: old?.createdAt ?? Date.now() };
    void run(
      () => save(plot),
      () => {
        if (!old) choose(plot.id);
        leave();
      },
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: old ? t.plots.editTitle : t.plots.newTitle }} />
      <Field label={t.plots.name} value={name} onChangeText={setName} hint={t.plots.nameHint} maxLength={60} error={tried && !name.trim() ? t.plots.needName : null} />
      <View style={{ gap: gap.s }}>
        <Text kind="strong">{t.plots.crop}</Text>
        <Choice value={cropId} onChange={setCropId} options={CROPS.map((c) => ({ value: c.id, label: cropName(c) }))} />
      </View>
      <View style={{ gap: gap.s }}>
        <Field label={t.plots.area} hint={t.plots.areaHint} value={areaText} onChangeText={setAreaText} keyboardType="decimal-pad" maxLength={12} error={tried && area === null ? t.plots.needArea : null} />
        <Choice<AreaUnit> value={unit} onChange={setUnit} options={(["sot", "ha", "m2"] as const).map((u) => ({ value: u, label: t.units[u] }))} />
      </View>
      {failed && <ErrorText>{t.measure.saveFailed}</ErrorText>}
      <Button label={t.common.save} busy={busy} onPress={submit} />
      {old && <Button kind="danger" label={t.common.remove} disabled={busy} onPress={() => confirm(t.plots.removeQ, t.common.remove, t.common.cancel, () => void run(() => remove(old.id), () => router.dismissTo("/plots")))} />}
    </Screen>
  );
}
