import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, View, type ScrollViewInstance } from "react-native";
import { lookAtPlant } from "@/api/agronomist";
import type { Problem } from "@/api/server";
import { usePlots } from "@/app-state/plots";
import { readKept, type Diagnosis, type KeptDiagnosis } from "@/domain/diagnosis";
import { formatDate } from "@/i18n/format";
import { useT } from "@/i18n/use-t";
import { pickPhoto, takeLeft, type Photo } from "@/media/photo";
import { Appear } from "@/ui/Appear";
import { Icon } from "@/ui/Icon";
import { Button, ErrorText, Field, Notice, Sheet, Text } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { color, gap, radius } from "@/ui/theme";

const KEY = "diagnosis";

export default function PhotoScreen() {
  const { store } = usePlots();
  const { t, lang } = useT();
  const [photo, setPhoto] = useState<Photo | null>(takeLeft);
  const [note, setNote] = useState("");
  const [answer, setAnswer] = useState<KeptDiagnosis | null>(null);
  const [status, setStatus] = useState<"ready" | "opening" | "thinking" | "denied" | "failed" | Problem>("ready");
  const waiting = useRef<AbortController | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  // The last answer is kept: spraying is done days after the photo, and there is no internet in the field
  useEffect(() => {
    let here = true;
    store.setting(KEY).then((json) => here && setAnswer((now) => now ?? readKept(json)), () => {});
    return () => {
      here = false;
      waiting.current?.abort();
    };
  }, [store]);

  async function pick(from: "camera" | "gallery") {
    setStatus("opening");
    const picked = await pickPhoto(from);
    if (picked.ok) {
      setPhoto(picked.photo);
      setNote("");
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
    setStatus(picked.ok || picked.reason === "cancelled" ? "ready" : picked.reason);
  }

  async function send() {
    if (!photo) return;
    setStatus("thinking");
    const wait = (waiting.current = new AbortController());
    const got = await lookAtPlant({ jpegBase64: photo.jpegBase64, note, lang }, wait.signal);
    if (got.ok) {
      const kept = { at: Date.now(), diagnosis: got.diagnosis };
      setAnswer(kept);
      setPhoto(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
      if (got.diagnosis.kind !== "notPlant") store.saveSetting(KEY, JSON.stringify(kept)).catch(() => {});
    }
    setStatus(got.ok || got.reason === "cancelled" ? "ready" : got.reason);
  }

  const busy = status === "thinking" || status === "opening";
  const pickers = (
    <>
      <Button icon="camera" kind={photo ? "quiet" : "primary"} label={photo ? t.photo.another : t.photo.camera} disabled={busy} onPress={() => void pick("camera")} />
      <Button kind="quiet" label={t.photo.gallery} disabled={busy} onPress={() => void pick("gallery")} />
    </>
  );
  const problem =
    status === "denied" ? (
      <>
        <ErrorText>{t.photo.denied}</ErrorText>
        <Button kind="quiet" label={t.device.openSettings} onPress={() => void Linking.openSettings()} />
      </>
    ) : status === "failed" ? <ErrorText>{t.photo.failed}</ErrorText>
    : status === "offline" ? <ErrorText>{t.photo.offline}</ErrorText>
    : status === "slow" || status === "busy" || status === "down" ? <ErrorText>{t.agronomist[status]}</ErrorText>
    : null;

  return (
    <Screen ref={scroll}>
      {photo ? (
        <>
          <Image source={{ uri: photo.uri }} resizeMode="cover" accessibilityLabel={t.photo.yours} style={{ width: "100%", height: 300, borderRadius: radius, backgroundColor: color.track }} />
          {status === "thinking" ? (
            <>
              <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: gap.s }}>
                <ActivityIndicator color={color.leaf} />
                <Text style={{ flex: 1 }}>{t.photo.thinking}</Text>
              </View>
              <Button kind="quiet" label={t.common.cancel} onPress={() => waiting.current?.abort()} />
            </>
          ) : (
            <>
              {problem}
              <Field label={t.photo.note} hint={t.photo.noteHint} value={note} onChangeText={setNote} multiline maxLength={500} style={{ maxHeight: 130 }} />
              <Button label={status === "ready" || status === "opening" ? t.photo.send : t.common.retry} disabled={busy} onPress={() => void send()} />
              {pickers}
            </>
          )}
        </>
      ) : (
        <>
          {answer ? (
            <Appear key={answer.at}>
              <Answer {...answer} />
            </Appear>
          ) : (
            <Sheet ornament>
              <Text kind="title">{t.photo.how}</Text>
              {t.photo.tips.map((tip, i) => <Numbered key={tip} n={i + 1}>{tip}</Numbered>)}
            </Sheet>
          )}
          {problem}
          {pickers}
        </>
      )}
    </Screen>
  );
}

const Numbered = ({ n, children }: { n: number; children: string }) => (
  <View style={{ flexDirection: "row", gap: gap.m }}>
    <Text kind="title" style={{ minWidth: gap.l, color: color.emberText }}>{n}</Text>
    <Text selectable style={{ flex: 1 }}>{children}</Text>
  </View>
);

function Answer({ at, diagnosis: d }: { at: number; diagnosis: Diagnosis }) {
  const { t } = useT();
  if (d.kind === "notPlant")
    return (
      <Notice title={t.photo.notPlant}>
        <Text>{t.photo.notPlantBody}</Text>
      </Notice>
    );
  const sick = d.kind === "sick";
  const hurry = sick && d.urgency !== "watch";
  return (
    <View style={{ gap: gap.l }}>
      <Sheet ornament>
        <Text kind="soft">{[d.plant, formatDate(at)].filter(Boolean).join(", ")}</Text>
        <Text kind="head" selectable accessibilityLiveRegion="polite">{sick ? d.name : t.photo.healthy}</Text>
        {sick && d.latin !== "" && <Text kind="soft" selectable>{d.latin}</Text>}
        {/* a guess must not hurry anyone into spraying */}
        {sick && !d.unsure && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: gap.s }}>
            <Icon name={hurry ? "warning" : "check"} color={hurry ? color.emberText : color.leaf} />
            <Text kind="strong" style={{ flex: 1, color: hurry ? color.emberText : color.leaf }}>{t.photo.urgency[d.urgency]}</Text>
          </View>
        )}
        {!sick && d.notes !== "" && <Text selectable>{d.notes}</Text>}
      </Sheet>
      {d.unsure && (
        <Notice title={t.photo.unsure}>
          <Text>{t.photo.unsureBody}</Text>
        </Notice>
      )}
      {sick && (
        <Sheet>
          <Text kind="title">{t.photo.treatment}</Text>
          {d.treatment.map((s, i) => <Numbered key={i} n={i + 1}>{s}</Numbered>)}
          <Text kind="strong">{t.photo.dose}</Text>
        </Sheet>
      )}
      {([["symptoms", d.symptoms], ["causes", d.causes], ["prevention", d.prevention]] as const).map(
        ([key, items]) =>
          sick && items.length > 0 && (
            <Sheet key={key}>
              <Text kind="title">{t.photo[key]}</Text>
              {items.map((s, i) => <Text key={i} selectable>• {s}</Text>)}
            </Sheet>
          ),
      )}
      {sick && d.notes !== "" && <Text selectable>{d.notes}</Text>}
      <Text kind="soft">{t.agronomist.note}</Text>
    </View>
  );
}
