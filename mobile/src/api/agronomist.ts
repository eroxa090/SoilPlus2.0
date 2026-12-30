import type { SoilReading } from "@core/soil-reading";
import { forModel, type Message } from "@/domain/chat";
import { readDiagnosis, type Diagnosis } from "@/domain/diagnosis";
import type { Lang } from "@/i18n/dict";
import { post, type Problem } from "./server";

/** The model thinks for a while; on field internet the answer takes longer still, and a photo longer yet. */
const CHAT_MS = 60_000;
const PHOTO_MS = 90_000;

type No = { ok: false; reason: Problem | "cancelled" };

export async function ask(input: { messages: Message[]; reading: SoilReading | null; cropId?: string; areaM2?: number }, signal: AbortSignal): Promise<{ ok: true; reply: string } | No> {
  const sent = await post("/api/chat", { ...input, messages: forModel(input.messages), client: "app" }, { signal, timeoutMs: CHAT_MS });
  if (!sent.ok) return sent;
  const { reply } = sent.data;
  return typeof reply === "string" && reply.trim() ? { ok: true, reply: reply.trim() } : { ok: false, reason: "down" };
}

export async function lookAtPlant(input: { jpegBase64: string; note: string; lang: Lang }, signal: AbortSignal): Promise<{ ok: true; diagnosis: Diagnosis } | No> {
  const body = { imageBase64: input.jpegBase64, mimeType: "image/jpeg", note: input.note.trim() || undefined, lang: input.lang };
  const sent = await post("/api/diagnose", body, { signal, timeoutMs: PHOTO_MS });
  if (!sent.ok) return sent;
  const diagnosis = readDiagnosis(sent.data.diagnosis);
  return diagnosis ? { ok: true, diagnosis } : { ok: false, reason: "down" };
}
