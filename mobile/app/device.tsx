import { useState } from "react";
import { View } from "react-native";
import { useSettings } from "@/app-state/settings";
import { useDevice } from "@/device/DeviceProvider";
import { isIpv4 } from "@/device/discovery";
import { correctPh, isUsable } from "@/domain/ph-correction";
import { useT } from "@/i18n/use-t";
import { Button, Field, Sheet, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { color } from "@/ui/theme";

export default function DeviceScreen() {
  const { state, find, connect, stop } = useDevice();
  const { settings } = useSettings();
  const { t } = useT();
  const [address, setAddress] = useState(settings.lastAddress ?? "");
  const [tried, setTried] = useState(false);
  const typed = address.trim().replace(/,/g, ".");
  const title = { live: t.device.live, searching: t.device.searching, connecting: t.device.connecting, lost: t.device.lost, idle: t.device.off, notFound: t.device.notFoundTitle }[state.status];

  return (
    <Screen>
      <Sheet dark>
        <Text kind="head" dark accessibilityLiveRegion="polite">{title}</Text>
        {"address" in state && <Text kind="soft" dark>{state.address}</Text>}
        {state.status === "searching" && <Text dark>{t.device.waiting}</Text>}
        {state.status === "connecting" && <Text dark>{t.device.connectingBody}</Text>}
        {state.status === "notFound" && t.device.checks.map((c) => <Text key={c} dark>• {c}</Text>)}
        {state.status === "live" || state.status === "searching" || state.status === "connecting" ? (
          <Button kind="onDark" label={state.status === "live" ? t.device.stop : t.common.cancel} onPress={stop} />
        ) : (
          <Button kind="onDark" label={t.device.find} onPress={find} />
        )}
      </Sheet>

      <Sheet>
        <Text kind="title">{t.device.setupTitle}</Text>
        {t.device.setup.map((s, i) => (
          <View key={s} style={{ flexDirection: "row", gap: 12 }}>
            <Text kind="title" style={{ width: 18, color: color.ember }}>{i + 1}</Text>
            <Text style={{ flex: 1 }}>{s}</Text>
          </View>
        ))}
      </Sheet>

      <PhSheet />

      <Sheet>
        <Text kind="title">{t.device.manualTitle}</Text>
        <Text>{t.device.manualBody}</Text>
        <Field label="IP" value={address} onChangeText={setAddress} keyboardType="decimal-pad" autoCorrect={false} placeholder="192.168.43.120" maxLength={15} error={tried && !isIpv4(typed) ? t.device.badAddress : null} />
        <Button
          kind="quiet"
          label={t.device.connect}
          onPress={() => {
            setTried(true);
            if (isIpv4(typed)) connect(typed);
          }}
        />
      </Sheet>
    </Screen>
  );
}

function PhSheet() {
  const { state } = useDevice();
  const { settings, update } = useSettings();
  const { t, num } = useT();
  const [at7, setAt7] = useState<number | null>(null);
  const [at4, setAt4] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  const c = settings.phCorrection;
  // While a correction is on, the figure is already corrected: it must come off before measuring a new one.
  const ph = state.status === "live" ? (state.reading?.ph ?? null) : null;

  function take(which: 7 | 4) {
    if (ph === null) return;
    const seven = which === 7 ? ph : at7;
    const four = which === 4 ? ph : at4;
    setAt7(seven);
    setAt4(four);
    setBad(false);
    if (seven === null || four === null) return;
    const next = { shownAt7: seven, shownAt4: four };
    if (isUsable(next)) update({ phCorrection: next });
    else setBad(true);
    setAt7(null);
    setAt4(null);
  }

  return (
    <Sheet>
      <Text kind="title">{t.ph.title}</Text>
      {c ? (
        <>
          <Text kind="strong" style={{ color: color.leaf }}>{t.ph.on}</Text>
          <Text kind="soft">
            {num(c.shownAt7, 2)} → {num(correctPh(c.shownAt7, c), 2)}, {num(c.shownAt4, 2)} → {num(correctPh(c.shownAt4, c), 2)}
          </Text>
          <Button kind="quiet" label={t.ph.clear} onPress={() => update({ phCorrection: null })} />
        </>
      ) : (
        <>
          <Text>{t.ph.body}</Text>
          {ph === null ? <Text kind="soft">{t.ph.needLive}</Text> : <Text kind="strong">{t.ph.shows} {num(ph, 2, true)}</Text>}
          <Button kind="quiet" disabled={ph === null} label={at7 === null ? t.ph.at7 : `pH 7 → ${num(at7, 2)}`} onPress={() => take(7)} />
          <Button kind="quiet" disabled={ph === null} label={at4 === null ? t.ph.at4 : `pH 4 → ${num(at4, 2)}`} onPress={() => take(4)} />
          {bad && <Text accessibilityLiveRegion="assertive" style={{ color: color.ember }}>{t.ph.bad}</Text>}
        </>
      )}
    </Sheet>
  );
}
