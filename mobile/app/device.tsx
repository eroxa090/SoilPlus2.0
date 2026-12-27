import { useRef, useState } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { useSettings } from "@/app-state/settings";
import { useDevice } from "@/device/DeviceProvider";
import { isIpv4 } from "@/device/discovery";
import { correctPh, phProblem } from "@/domain/ph-correction";
import { useT } from "@/i18n/use-t";
import { confirm } from "@/ui/confirm";
import { Button, ErrorText, Field, Notice, Sheet, Text } from "@/ui/kit";
import { NotFound } from "@/ui/NotFound";
import { Screen } from "@/ui/Screen";
import { color, gap } from "@/ui/theme";

export default function DeviceScreen() {
  const { state, find, connect, stop } = useDevice();
  const { settings } = useSettings();
  const { t } = useT();
  const [address, setAddress] = useState(settings.lastAddress ?? "");
  const [tried, setTried] = useState(false);
  const typed = address.trim().replace(/,/g, ".");
  const title = { live: t.device.live, searching: t.device.searching, connecting: t.device.connecting, lost: t.device.lost, idle: t.device.off, notFound: t.device.notFoundTitle, noAnswer: t.device.noAnswerTitle };
  const top = useRef<ScrollViewInstance>(null);

  const active = state.status === "live" || state.status === "searching" || state.status === "connecting";
  const go = <Button label={state.status === "notFound" ? t.common.retry : t.device.find} onPress={find} />;

  return (
    <Screen ref={top}>
      {active || state.status === "idle" ? (
        <Sheet ornament>
          <Text kind="head" accessibilityLiveRegion="polite">{title[state.status]}</Text>
          {"address" in state && <Text kind="soft">{state.address}</Text>}
          {state.status === "searching" && <Text>{t.device.waiting}</Text>}
          {state.status === "connecting" && <Text>{t.device.connectingBody}</Text>}
          {active ? <Button kind="quiet" label={state.status === "live" ? t.device.stop : t.common.cancel} onPress={stop} /> : go}
        </Sheet>
      ) : state.status === "notFound" ? (
        <NotFound>{go}</NotFound>
      ) : (
        <Notice title={title[state.status]}>
          {"address" in state && <Text kind="strong">{state.address}</Text>}
          <Text>{state.status === "lost" ? t.device.lostBody : t.device.noAnswerBody}</Text>
          {go}
        </Notice>
      )}

      <Sheet>
        <Text kind="title">{t.device.setupTitle}</Text>
        {t.device.setup.map((s, i) => (
          <View key={s} style={{ flexDirection: "row", gap: gap.m }}>
            <Text kind="title" style={{ width: gap.l, color: color.emberText }}>{i + 1}</Text>
            <Text style={{ flex: 1 }}>{s}</Text>
          </View>
        ))}
      </Sheet>

      <PhSheet />

      <Sheet>
        <Text kind="title">{t.device.manualTitle}</Text>
        <Text>{t.device.manualBody}</Text>
        <Field label="IP" value={address} onChangeText={setAddress} keyboardType="decimal-pad" autoCorrect={false} maxLength={15} error={tried && !isIpv4(typed) ? t.device.badAddress : null} />
        <Button
          kind="quiet"
          label={t.device.connect}
          onPress={() => {
            setTried(true);
            if (!isIpv4(typed)) return;
            connect(typed);
            top.current?.scrollTo({ y: 0, animated: true }); // the answer comes up there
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
  const [bad, setBad] = useState<"same" | "off" | null>(null);
  const [notKept, setNotKept] = useState(false);
  const c = settings.phCorrection;
  // While a correction is on, the figure is already corrected: it must come off before measuring a new one.
  const ph = state.status === "live" ? (state.reading?.ph ?? null) : null;

  function take(which: 7 | 4) {
    if (ph === null) return;
    const seven = which === 7 ? ph : at7;
    const four = which === 4 ? ph : at4;
    setAt7(seven);
    setAt4(four);
    setBad(null);
    if (seven === null || four === null) return;
    const next = { shownAt7: seven, shownAt4: four };
    const problem = phProblem(next);
    if (problem) setBad(problem);
    else void update({ phCorrection: next }).then((ok) => setNotKept(!ok));
    setAt7(null);
    setAt4(null);
  }

  return (
    <Sheet>
      <Text kind="title">{t.ph.title}</Text>
      {c ? (
        <>
          <Text kind="strong" style={{ color: color.leaf }}>{t.ph.on}</Text>
          {[c.shownAt7, c.shownAt4].map((n) => <Text key={n}>{t.ph.was(num(n, 2), num(correctPh(n, c), 2))}</Text>)}
          {notKept && <ErrorText>{t.ph.notKept}</ErrorText>}
          <Button kind="quiet" label={t.ph.clear} onPress={() => confirm(t.ph.clearQ, t.ph.clear, t.common.cancel, () => void update({ phCorrection: null }))} />
        </>
      ) : (
        <>
          <Text>{t.ph.body}</Text>
          {ph === null ? <Text kind="soft">{t.ph.needLive}</Text> : <Text kind="strong">{t.ph.shows} {num(ph, 2, true)}</Text>}
          {([7, 4] as const).map((buffer) => {
            const kept = buffer === 7 ? at7 : at4;
            if (kept !== null) return <Text key={buffer} kind="strong" style={{ color: color.leaf }}>{t.ph.kept(buffer, num(kept, 2))}</Text>;
            return <Button key={buffer} kind="quiet" disabled={ph === null} label={buffer === 7 ? t.ph.at7 : t.ph.at4} onPress={() => take(buffer)} />;
          })}
          {(at7 !== null || at4 !== null) && <Text>{t.ph.nextOne}</Text>}
          {bad && <ErrorText>{t.ph[bad]}</ErrorText>}
        </>
      )}
    </Sheet>
  );
}
