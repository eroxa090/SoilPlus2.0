import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ask } from "@/api/agronomist";

const question = { messages: [{ role: "user" as const, content: "Сколько лить?" }], reading: null };
const answer = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const hangs = (_: unknown, { signal }: RequestInit) => new Promise<Response>((_ok, no) => signal!.addEventListener("abort", () => no(signal!.reason)));
const never = () => new AbortController().signal;
let fetched: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", (fetched = vi.fn()));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("asking the agronomist", () => {
  it("sends the question and returns the reply", async () => {
    fetched.mockResolvedValue(answer({ reply: " Лейте. ", model: "gemini-2.5-flash" }));
    expect(await ask({ ...question, cropId: "corn", areaM2: 600 }, never())).toEqual({ ok: true, reply: "Лейте." });
    expect(JSON.parse(fetched.mock.calls[0][1].body)).toEqual({ ...question, cropId: "corn", areaM2: 600, client: "app" });
  });
  it.each([
    ["busy", answer({}, 429)],
    ["down", answer({}, 500)],
    ["down", answer("<html>")],
    ["down", answer({ reply: "" })],
    ["down", answer({ reply: "Open the Connect page", model: "offline-heuristic" })],
  ])("%s", async (reason, res) => {
    fetched.mockResolvedValue(res);
    expect(await ask(question, never())).toEqual({ ok: false, reason });
  });
  it("tells no internet, a slow answer and a change of mind apart", async () => {
    fetched.mockRejectedValue(new TypeError("Network request failed"));
    expect(await ask(question, never())).toEqual({ ok: false, reason: "offline" });
    fetched.mockImplementation(hangs);
    const slow = ask(question, never());
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await slow).toEqual({ ok: false, reason: "slow" });
    const stop = new AbortController();
    const left = ask(question, stop.signal);
    stop.abort();
    expect(await left).toEqual({ ok: false, reason: "cancelled" });
  });
});
