import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask, type Message } from "@/api/agronomist";
import { usePlots } from "@/app-state/plots";
import { useDevice } from "@/device/DeviceProvider";
import { isFromSoil } from "@/domain/advice";
import { areaM2 } from "@/domain/model";
import { useT } from "@/i18n/use-t";
import { Button, Field, Text } from "@/ui/kit";
import { color, gap, radius } from "@/ui/theme";

export default function AgronomistScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { current: plot } = usePlots();
  const { state } = useDevice();
  // The server counts litres from whatever it is given, so a probe in the air must not get there
  const reading = state.status === "live" && state.reading && isFromSoil(state.reading) ? state.reading : null;
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"ready" | "thinking" | "offline" | "busy" | "down">("ready");
  const scroll = useRef<ScrollViewInstance>(null);

  async function send(history: Message[]) {
    setMessages(history);
    setStatus("thinking");
    const answer = await ask({ messages: history, reading, cropId: plot?.cropId, areaM2: plot ? areaM2(plot) : undefined });
    if (answer.ok) setMessages([...history, { role: "assistant", content: answer.reply }]);
    setStatus(answer.ok ? "ready" : answer.reason);
  }

  function submit() {
    const content = draft.trim();
    if (!content || status === "thinking") return;
    setDraft("");
    // An unanswered question is replaced, not stacked: the model expects turns to alternate.
    const answered = messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    void send([...answered, { role: "user", content }]);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: color.paper, paddingTop: insets.top }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })} contentContainerStyle={{ padding: gap.l, gap: gap.l, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <Text kind="head">{t.agronomist.title}</Text>
        <View style={{ gap: 4 }}>
          <Text>{t.agronomist.greeting}</Text>
          <Text kind="soft">{reading ? t.agronomist.withReading : t.agronomist.withoutReading} {t.agronomist.note}</Text>
        </View>
        {messages.map((m, i) =>
          m.role === "user" ? (
            <View key={i} style={{ alignSelf: "flex-end", maxWidth: "88%", backgroundColor: color.ink, borderRadius: radius, padding: gap.m }}>
              <Text dark selectable>{m.content}</Text>
            </View>
          ) : (
            <Text key={i} selectable>{m.content}</Text>
          ),
        )}
        {status === "thinking" && (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 10 }}>
            <ActivityIndicator color={color.leaf} />
            <Text kind="soft">{t.agronomist.thinking}</Text>
          </View>
        )}
        {status !== "ready" && status !== "thinking" && (
          <View accessibilityLiveRegion="assertive" style={{ gap: gap.m }}>
            <Text style={{ color: color.ember }}>{t.agronomist[status]}</Text>
            <Button kind="quiet" label={t.common.retry} onPress={() => void send(messages)} />
          </View>
        )}
      </ScrollView>
      <View style={{ padding: gap.m, gap: gap.s, backgroundColor: color.sheet, borderTopWidth: 1, borderTopColor: color.line }}>
        <Field label={t.agronomist.placeholder} value={draft} onChangeText={setDraft} multiline maxLength={2000} style={{ maxHeight: 130 }} />
        <Button label={t.agronomist.send} disabled={!draft.trim()} busy={status === "thinking"} onPress={submit} />
      </View>
    </KeyboardAvoidingView>
  );
}
