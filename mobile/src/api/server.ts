const API = process.env.EXPO_PUBLIC_API_URL ?? "https://soil-plus20.vercel.app";

export type Problem = "offline" | "slow" | "busy" | "down";
export type Sent = { ok: true; data: Record<string, unknown> } | { ok: false; reason: Problem | "cancelled" };

/**
 * One question to the site's server, where the keys live. Tells apart no internet, a slow
 * answer and a server out of order: the farmer can do something about the first two only.
 */
export async function post(path: string, body: unknown, { signal, timeoutMs }: { signal: AbortSignal; timeoutMs: number }): Promise<Sent> {
  const stop = new AbortController();
  let slow = false;
  let reached = false;
  const timer = setTimeout(() => {
    slow = true;
    stop.abort();
  }, timeoutMs);
  const cancel = () => stop.abort();
  signal.addEventListener("abort", cancel);
  try {
    const res = await fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
    reached = true;
    if (res.status === 429) return { ok: false, reason: "busy" };
    if (!res.ok) return { ok: false, reason: "down" };
    const data: unknown = await res.json();
    // When the model is out the server answers with a stock text, not with an answer
    if (!data || typeof data !== "object" || (data as { model?: unknown }).model === "offline-heuristic") return { ok: false, reason: "down" };
    return { ok: true, data: data as Record<string, unknown> };
  } catch {
    if (signal.aborted) return { ok: false, reason: "cancelled" };
    return { ok: false, reason: slow ? "slow" : reached ? "down" : "offline" };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
