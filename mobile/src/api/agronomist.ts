import type { SoilReading } from "@core/soil-reading";
import { forModel, type Message } from "@/domain/chat";

const API = process.env.EXPO_PUBLIC_API_URL ?? "https://soil-plus20.vercel.app";
/** The model thinks for a while; on field internet the answer takes longer still. */
const TIMEOUT_MS = 60_000;

export type Problem = "offline" | "slow" | "busy" | "down";
export type Answer = { ok: true; reply: string } | { ok: false; reason: Problem | "cancelled" };

/** The keys live on the site's server; the app only sends the question there. */
export async function ask(input: { messages: Message[]; reading: SoilReading | null; cropId?: string; areaM2?: number }, signal: AbortSignal): Promise<Answer> {
  const stop = new AbortController();
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    stop.abort();
  }, TIMEOUT_MS);
  const cancel = () => stop.abort();
  signal.addEventListener("abort", cancel);
  let reached = false;
  try {
    const res = await fetch(`${API}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, messages: forModel(input.messages), client: "app" }),
      signal: stop.signal,
    });
    reached = true;
    if (res.status === 429) return { ok: false, reason: "busy" };
    if (!res.ok) return { ok: false, reason: "down" };
    const { reply, model } = (await res.json()) as { reply?: unknown; model?: unknown };
    // When the model is out the server answers with a stock English text about its own web pages
    if (typeof reply !== "string" || !reply.trim() || model === "offline-heuristic") return { ok: false, reason: "down" };
    return { ok: true, reply: reply.trim() };
  } catch {
    if (signal.aborted) return { ok: false, reason: "cancelled" };
    return { ok: false, reason: slow ? "slow" : reached ? "down" : "offline" };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
