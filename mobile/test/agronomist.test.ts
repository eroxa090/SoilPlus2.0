import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ask, lookAtPlant } from "@/api/agronomist";
import { readDiagnosis, readKept } from "@/domain/diagnosis";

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

describe("showing a plant to the agronomist", () => {
  const blight = {
    isPlant: true, plantSpecies: "Картофель", disease: "Фитофтороз", latin: "Phytophthora infestans", confidence: 85, severity: "moderate", urgency: "act_now",
    symptoms: ["бурые пятна"], causes: ["сырость"], treatment: ["**Уберите** больные листья", " "], prevention: ["севооборот"], notes: "",
  };
  const photo = { jpegBase64: "AAAA", note: "  после дождя ", lang: "kk" as const };

  it("sends the photo with the farmer's language and returns what to do", async () => {
    fetched.mockResolvedValue(answer({ diagnosis: blight, model: "gemini-2.5-flash" }));
    const got = await lookAtPlant(photo, never());
    expect(fetched.mock.calls[0][0]).toMatch(/\/api\/diagnose$/);
    expect(JSON.parse(fetched.mock.calls[0][1].body)).toEqual({ imageBase64: "AAAA", mimeType: "image/jpeg", note: "после дождя", lang: "kk" });
    expect(got).toMatchObject({ ok: true, diagnosis: { kind: "sick", name: "Фитофтороз", plant: "Картофель", unsure: false, urgency: "act_now", treatment: ["Уберите больные листья"] } });
  });
  it("does not pass the server's stock text off as a diagnosis", async () => {
    fetched.mockResolvedValue(answer({ diagnosis: { ...blight, disease: "Анализ временно недоступен" }, model: "offline-heuristic" }));
    expect(await lookAtPlant(photo, never())).toEqual({ ok: false, reason: "down" });
    fetched.mockResolvedValue(answer({ model: "gemini-2.5-flash" }));
    expect(await lookAtPlant(photo, never())).toEqual({ ok: false, reason: "down" });
  });
  it("tells healthy, not a plant and a guess apart", () => {
    expect(readDiagnosis({ ...blight, severity: "none", treatment: [] })?.kind).toBe("healthy");
    expect(readDiagnosis({ isPlant: false })?.kind).toBe("notPlant");
    expect(readDiagnosis({ ...blight, confidence: 40 })?.unsure).toBe(true);
    expect(readDiagnosis({ ...blight, confidence: undefined })?.unsure).toBe(true);
    expect(readDiagnosis({ ...blight, treatment: [] })).toBeNull();
  });
  it("reads the kept answer back the same, and nothing from rubbish", () => {
    for (const from of [blight, { ...blight, confidence: 10 }, { ...blight, severity: "none" }]) {
      const kept = { at: 5, diagnosis: readDiagnosis(from)! };
      expect(readKept(JSON.stringify(kept))).toEqual(kept);
    }
    for (const bad of [null, "{", "5", "{}", '{"at":"x"}']) expect(readKept(bad)).toBeNull();
  });
});
