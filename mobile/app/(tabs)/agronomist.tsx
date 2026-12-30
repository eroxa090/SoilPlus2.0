import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/api/agronomist";
import type { Problem } from "@/api/server";
import { usePlots } from "@/app-state/plots";
import { useDevice } from "@/device/DeviceProvider";
import { conclusive } from "@/device/readings";
import { KEEP, readChat, type Message } from "@/domain/chat";
import { areaM2 } from "@/domain/model";
import { useT } from "@/i18n/use-t";
import { confirm } from "@/ui/confirm";
import { Icon } from "@/ui/Icon";
import { Button, ErrorText, press, Sheet, Text } from "@/ui/kit";
import { Rich } from "@/ui/Rich";
import { color, font, gap, radius, TOUCH } from "@/ui/theme";

const KEY = "chat";

export default function AgronomistScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { store, current: plot } = usePlots();
  const { state } = useDevice();
  const reading = conclusive(state);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"ready" | "thinking" | Problem>("ready");
  const scroll = useRef<ScrollViewInstance>(null);
  /** Where the view goes when the talk grows: down to a new question, but to the first line of an answer. */
  const follow = useRef<"end" | "answer">("end");
  const waiting = useRef<AbortController | null>(null);

  useEffect(() => {
    let here = true;
    store.setting(KEY).then((json) => here && setMessages((now) => (now.length ? now : readChat(json))), () => {});
    return () => {
      here = false;
      waiting.current?.abort();
    };
  }, [store]);

  function keep(list: Message[]) {
    const kept = list.slice(-KEEP);
    setMessages(kept);
    // The talk is on the screen anyway; if the phone cannot store it, only the next launch starts empty
    store.saveSetting(KEY, JSON.stringify(kept)).catch(() => {});
  }

  async function send(history: Message[]) {
    follow.current = "end";
    keep(history);
    setStatus("thinking");
    const wait = (waiting.current = new AbortController());
    const answer = await ask({ messages: history, reading, cropId: plot?.cropId, areaM2: plot ? areaM2(plot) : undefined }, wait.signal);
    if (answer.ok) {
      follow.current = "answer";
      keep([...history, { role: "assistant", content: answer.reply }]);
    }
    setStatus(answer.ok || answer.reason === "cancelled" ? "ready" : answer.reason);
  }

  const canSend = !!draft.trim() && status !== "thinking";
  function submit() {
    if (!canSend) return;
    setDraft("");
    void send([...messages, { role: "user", content: draft.trim() }]);
  }

  const unanswered = status !== "thinking" && messages.at(-1)?.role === "user";
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: color.paper, paddingTop: insets.top }}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => follow.current === "end" && messages.length > 0 && scroll.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: gap.l, gap: gap.l, width: "100%", maxWidth: 640, alignSelf: "center" }}
      >
        <Text kind="head">{t.agronomist.title}</Text>
        <View style={{ gap: gap.xs }}>
          <Text>{t.agronomist.greeting}</Text>
          <Text kind="soft">{reading ? t.agronomist.withReading : t.agronomist.withoutReading} {t.agronomist.note}</Text>
        </View>
        <Button kind="quiet" icon="camera" label={t.photo.open} onPress={() => router.push("/photo")} />
        {messages.map((m, i) =>
          m.role === "user" ? (
            <View key={i} style={{ alignSelf: "flex-end", maxWidth: "88%", backgroundColor: color.ink, borderRadius: radius, padding: gap.m }}>
              <Text dark selectable>{m.content}</Text>
            </View>
          ) : (
            <Sheet
              key={i}
              onLayout={(e) => {
                if (follow.current === "answer" && i === messages.length - 1) scroll.current?.scrollTo({ y: e.nativeEvent.layout.y - gap.l, animated: true });
              }}
            >
              <Rich>{m.content}</Rich>
            </Sheet>
          ),
        )}
        {status === "thinking" && (
          <View accessibilityLiveRegion="polite" style={{ gap: gap.m }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: gap.s }}>
              <ActivityIndicator color={color.leaf} />
              <Text kind="soft">{t.agronomist.thinking}</Text>
            </View>
            <Button kind="quiet" label={t.common.cancel} onPress={() => waiting.current?.abort()} />
          </View>
        )}
        {unanswered && (
          <View style={{ gap: gap.m }}>
            {status !== "ready" && <ErrorText>{t.agronomist[status]}</ErrorText>}
            <Button kind="quiet" label={t.common.retry} onPress={() => void send(messages)} />
          </View>
        )}
        {messages.length > 0 && status !== "thinking" && (
          <Button
            kind="quiet"
            label={t.agronomist.clear}
            onPress={() =>
              confirm(t.agronomist.clearQ, t.common.remove, t.common.cancel, () => {
                keep([]);
                setStatus("ready");
              })
            }
          />
        )}
      </ScrollView>
      <View style={{ padding: gap.m, gap: gap.xs, backgroundColor: color.sheet, borderTopWidth: 1, borderTopColor: color.edge }}>
        <Text kind="strong">{t.agronomist.placeholder}</Text>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: gap.s }}>
          <TextInput
            accessibilityLabel={t.agronomist.placeholder}
            value={draft}
            onChangeText={setDraft}
            multiline
            numberOfLines={1}
            maxLength={2000}
            style={{ flex: 1, minHeight: TOUCH, maxHeight: 130, borderWidth: 2, borderColor: color.trackEdge, borderRadius: radius, paddingHorizontal: gap.m, paddingVertical: gap.m, backgroundColor: color.sheet, color: color.ink, fontFamily: font.text, fontSize: 18, lineHeight: 24, textAlignVertical: "top", fontVariant: ["lining-nums"] }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.agronomist.send}
            accessibilityState={{ disabled: !canSend, busy: status === "thinking" }}
            disabled={!canSend}
            onPress={submit}
            style={(s) => [{ width: 56, height: TOUCH, borderRadius: radius, alignItems: "center", justifyContent: "center", backgroundColor: canSend ? color.ink : color.track }, press(s)]}
          >
            <Icon name="up" weight={2.6} color={canSend ? color.milk : color.inkSoft} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
