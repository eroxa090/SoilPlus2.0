import { describe, expect, it, vi } from "vitest";
import { computeIrrigation } from "@core/irrigation";
import { createSmoother, parseFrame } from "@core/soil-reading";
import { advise, roundLitres, steady, trouble } from "@/domain/advice";
import { forModel, readChat } from "@/domain/chat";
import { CROPS, getCrop } from "@/domain/crops";
import { areaM2, parseArea } from "@/domain/model";
import { correctPh, isUsable, phProblem } from "@/domain/ph-correction";
import { richLines } from "@/domain/rich-text";
import { candidates, scan } from "@/device/discovery";
import { conclusive, withCorrection } from "@/device/readings";
import { DICTS } from "@/i18n/dict";
import { formatNumber, pluralRu } from "@/i18n/format";
import { readSettings } from "@/domain/settings";

const wheat = getCrop("wheat")!;
const soil = { temp: 18, ph: 6.6, tds: 480, moist: 42 };

describe("board frames", () => {
  it("un-mirrors pH from old firmware and leaves new firmware alone", () => {
    expect(parseFrame('{"temp":18,"ph":10,"tds":400,"moist":50}')?.ph).toBe(4);
    expect(parseFrame('{"temp":18,"ph":10,"tds":400,"moist":50,"fw":1}')?.ph).toBe(4);
    expect(parseFrame('{"temp":18,"ph":6.4,"tds":400,"moist":50,"fw":2}')?.ph).toBe(6.4);
  });
  it("does not believe the salt of an old board without its temperature sensor", () => {
    expect(parseFrame('{"temp":0,"ph":7.4,"tds":2247,"moist":42}')?.tdsUnsure).toBe(true);
    expect(parseFrame('{"temp":18,"ph":7.4,"tds":2247,"moist":42}')).not.toHaveProperty("tdsUnsure");
    expect(parseFrame('{"temp":0,"ph":6.6,"tds":2247,"moist":42,"fw":2}')).not.toHaveProperty("tdsUnsure");
    const s = createSmoother();
    const corn = getCrop("corn")!;
    const doubted = s.next(parseFrame('{"temp":0,"ph":7.4,"tds":2247,"moist":42}')!);
    expect(advise(corn, doubted, 600)).toEqual(advise(corn, { ...doubted, tds: 600 }, 600));
    expect(advise(corn, doubted, 600)).toMatchObject({ factors: [] });
  });
  it("ignores the greeting and broken frames", () => {
    for (const f of ['{"hello":"SoilPlus online"}', "not json", '{"temp":null,"ph":6,"tds":1,"moist":1}', '{"temp":1e999,"ph":6,"tds":1,"moist":1}', new ArrayBuffer(2)]) expect(parseFrame(f)).toBeNull();
  });
  it("drops a spike", () => {
    const s = createSmoother();
    for (let i = 0; i < 10; i++) s.next(soil);
    expect(s.next({ ...soil, ph: 9.9, tds: 4000 })).toEqual(soil);
  });
  it("forgets the last bed after five seconds, however slowly the board talks", () => {
    let t = 0;
    const s = createSmoother({ maxAgeMs: 5000, now: () => t });
    for (let i = 0; i < 25; i++) s.next({ ...soil, moist: 20 }), (t += 900);
    let r = soil;
    for (let i = 0; i < 6; i++) (r = s.next({ ...soil, moist: 60 })), (t += 900);
    expect(r.moist).toBe(60);
  });
});

describe("advice", () => {
  it("uses the site's figure for one watering", () => {
    const a = advise(wheat, soil, 10_000);
    const site = computeIrrigation({ crop: wheat, reading: soil, areaM2: 10_000 });
    expect(a).toMatchObject({ kind: "water", litres: site.litresPerEvent, times: site.eventsNeeded });
    expect(roundLitres(231_840)).toBe(232_000);
  });
  it("does not advise a flood while the probe is in the air", () => {
    expect(advise(wheat, { ...soil, moist: 0 }, 100).kind).toBe("notInSoil");
  });
  it("does not call dead wiring a wet field", () => {
    const dead = { temp: 0, ph: 14, tds: 0, moist: 100 };
    expect(advise(wheat, dead, 100).kind).toBe("fault");
    expect(correctPh(14, { shownAt7: 7.4, shownAt4: 4.8 })).toBe(14);
    expect([dead, { ...soil, moist: 0 }, soil].map(trouble)).toEqual(["fault", "notInSoil", null]);
  });
  it("does not call a moisture sensor without power a wet field", () => {
    expect(advise(wheat, { ...soil, moist: 100 }, 600)).toEqual({ kind: "tooWet" });
    expect(advise(wheat, { ...soil, moist: 99 }, 600).kind).toBe("enough");
  });
  it("counts small beds to the litre", () => {
    expect(advise(wheat, soil, 1)).toMatchObject({ kind: "water", litres: 23, litresPerM2: 23.2, times: 2 });
    expect(advise(getCrop("potato")!, { ...soil, moist: 73 }, 1)).toMatchObject({ kind: "water", litres: 2 });
    expect(advise(wheat, { ...soil, moist: 63 }, 0.5)).toMatchObject({ kind: "water", litres: 2 });
  });
  it("keeps the crop's pH in the figure", () => {
    const acid = advise(wheat, { ...soil, ph: 4.5 }, 10_000);
    const fine = advise(wheat, soil, 10_000);
    if (acid.kind !== "water" || fine.kind !== "water") throw new Error("both need water");
    expect(acid.factors).toEqual(["tooAcid"]);
    expect((acid.litres * acid.times) / (fine.litres * fine.times)).toBeCloseTo(0.85, 2);
  });
  it("never sends the farmer to measure before the water has soaked in", () => {
    for (const crop of CROPS)
      for (let moist = 3; moist < 100; moist++) {
        const a = advise(crop, { ...soil, moist }, 600);
        if (a.kind === "water") expect(a.checkInHours, `${crop.id} ${moist}`).toBeGreaterThanOrEqual(a.times > 1 ? a.hoursBetween : 12);
      }
  });
  it("holds the figure still while the sensors tremble, and lets a real change through", () => {
    const at = (moist: number) => advise(wheat, { ...soil, moist }, 600);
    const shown = at(42);
    expect(steady(shown, at(41.5))).toBe(shown);
    expect(steady(shown, at(38))).toEqual(at(38));
    expect(steady(shown, { kind: "notInSoil" })).toEqual({ kind: "notInSoil" });
    const salty = advise(wheat, { ...soil, tds: 6000 }, 600);
    expect(steady(shown, salty)).toBe(salty);
  });
  it("says enough when the soil is wet, and still reports salt", () => {
    expect(advise(wheat, { ...soil, moist: 70, tds: 5000 }, 100)).toMatchObject({ kind: "enough", factors: ["salty"] });
  });
  it("offers only crops with sourced limits", () => {
    expect(CROPS).toHaveLength(10);
  });
});

describe("area", () => {
  it.each([["12,5", 12.5], ["0.5", 0.5], ["1 200", 1200], ["", null], ["0", null], ["-3", null], ["1,2,3", null], ["abc", null]])("%s", (text, n) => expect(parseArea(text)).toBe(n));
});

describe("area in square metres", () => {
  it.each([["sot", 6, 600], ["ha", 2.5, 25_000], ["m2", 40, 40]] as const)("%s", (unit, area, m2) => expect(areaM2({ area, unit })).toBe(m2));
});

describe("pH correction", () => {
  it("puts both buffers where they belong", () => {
    const c = { shownAt7: 7.4, shownAt4: 4.8 };
    expect(correctPh(7.4, c)).toBe(7);
    expect(correctPh(4.8, c)).toBe(4);
  });
  it("refuses a probe that cannot tell the buffers apart", () => {
    const dead = { shownAt7: 7, shownAt4: 6.8 };
    expect(isUsable(dead)).toBe(false);
    expect(correctPh(6.1, dead)).toBe(6.1);
  });
  it("tells an electrode that was not moved from swapped or hopeless ones", () => {
    expect(phProblem({ shownAt7: 6.6, shownAt4: 6.58 })).toBe("same");
    expect(phProblem({ shownAt7: 4.1, shownAt4: 7.2 })).toBe("off");
    expect(phProblem({ shownAt7: 5.2, shownAt4: 2.4 })).toBe("off");
    expect(phProblem({ shownAt7: 7.4, shownAt4: 4.8 })).toBeNull();
  });
  it("does not turn a real reading into a dead sensor", () => {
    const c = { shownAt7: 7, shownAt4: 5.5 };
    expect(trouble({ ...soil, ph: correctPh(11.5, c) })).toBeNull();
    expect(trouble({ ...soil, ph: correctPh(3, c) })).toBeNull();
  });
  it("reaches the screens", () => {
    const live = { status: "live", address: "10.0.0.2", reading: { ...soil, ph: 7.4 } } as const;
    expect(withCorrection(live, { shownAt7: 7.4, shownAt4: 4.8 })).toMatchObject({ reading: { ph: 7, moist: 42 } });
    expect(withCorrection(live, null)).toEqual(live);
  });
});

describe("what the agronomist is told", () => {
  const live = (reading: typeof soil | null) => conclusive({ status: "live", address: "10.0.0.2", reading });
  it("gets only live readings from soil", () => {
    expect(live(soil)).toEqual(soil);
    expect([live(null), live({ ...soil, moist: 0 }), live({ ...soil, moist: 100 }), live({ ...soil, ph: 14 })]).toEqual([null, null, null, null]);
    expect(conclusive({ status: "lost", address: "10.0.0.2" })).toBeNull();
  });
  it("gets unanswered questions as one turn, and the talk survives rubbish", () => {
    const u = (content: string) => ({ role: "user" as const, content });
    const a = { role: "assistant" as const, content: "ok" };
    expect(forModel([u("1"), a, u("2"), u("3")])).toEqual([u("1"), a, u("2\n\n3")]);
    for (const bad of [null, "{", "{}", '[1,null,{"role":"x","content":"y"}]']) expect(readChat(bad)).toEqual([]);
    expect(readChat(JSON.stringify([u("1"), a]))).toEqual([u("1"), a]);
  });
});

describe("answers with markdown", () => {
  const flat = (s: string) => richLines(s).map((l) => (l.mark ?? "") + l.parts.map((p) => (p.bold ? `[${p.text}]` : p.text)).join(""));
  it("shows bold and lists, not asterisks", () => {
    expect(flat("## Почему\n\n**Коротко:** поливайте *вечером*.\n- раз\n* два\n2. три\n---")).toEqual(["[Почему]", "[Коротко:] поливайте вечером.", "•раз", "•два", "2.три"]);
  });
  it("leaves sums alone", () => expect(flat("2 * 3 * 4 = 24, 5*6*7")).toEqual(["2 * 3 * 4 = 24, 5*6*7"]));
});

describe("finding the board", () => {
  it("tries the last address first, then the phone's own network, never itself", () => {
    const list = candidates(["10.45.7.1"], "10.45.7.88", true);
    expect(list[0]).toBe("10.45.7.88");
    expect(list[1]).toBe("10.45.7.2");
    expect(list).not.toContain("10.45.7.1");
    expect(new Set(list).size).toBe(list.length);
  });
  it("an iPhone hotspot has only a handful of addresses before the fallback", () => {
    expect(candidates(["172.20.10.1"], null, false).slice(0, 13).every((ip) => ip.startsWith("172.20.10."))).toBe(true);
  });
  it("does not scan a public address", () => {
    expect(candidates(["8.8.8.8"], null, false).some((ip) => ip.startsWith("8.8."))).toBe(false);
  });
  it("adds the usual hotspots only when the phone could not say its own", () => {
    expect(candidates(["10.45.7.1"], null, true)).toHaveLength(253);
    expect(candidates([], null, true)).toEqual([]);
    expect(candidates([], null, false).length).toBeGreaterThan(200);
  });
  it("stops at the first board, lets a second one go, and gives up when there is none", async () => {
    const signal = new AbortController().signal;
    const list = candidates(["192.168.1.5"], null, true);
    const late = vi.fn();
    let asked = 0;
    const two = async (ip: string) => (asked++, ip.endsWith(".3") || ip.endsWith(".4") ? ip : null);
    expect(await scan(list, two, { signal, parallel: 4, late })).toEqual({ address: "192.168.1.3", value: "192.168.1.3" });
    expect(late).toHaveBeenCalledWith("192.168.1.4");
    expect(asked).toBeLessThan(20);
    expect(await scan(list, async () => null, { signal, parallel: 32 })).toBeNull();
  });
});

describe("numbers for reading", () => {
  it.each([[232000, 0, "232\u00a0000"], [1500, 0, "1500"], [6.4, 2, "6,4"], [-0.04, 1, "0"], [-3.5, 1, "−3,5"], [100, 0, "100"], [0.001, 4, "0,001"]])("%s", (n, d, s) => expect(formatNumber(n, d)).toBe(s));
  it("declines litres", () => {
    expect([1, 2, 5, 11, 14, 21, 402, 19200].map((n) => pluralRu(n, "литр", "литра", "литров"))).toEqual(["литр", "литра", "литров", "литров", "литров", "литр", "литра", "литров"]);
  });
});

describe("settings from the phone", () => {
  it("survives rubbish", () => {
    for (const bad of [null, "", "{", "null", "[]", '{"lang":"xx","plotId":5,"phCorrection":{"shownAt7":7,"shownAt4":6.9}}'])
      expect(readSettings(bad, "ru")).toEqual({ lang: "ru", plotId: null, lastAddress: null, phCorrection: null });
  });
  it("keeps everything that makes sense", () => {
    const good = { lang: "kk", plotId: "p1", lastAddress: "10.0.0.2", phCorrection: { shownAt7: 7.4, shownAt4: 4.8 } };
    expect(readSettings(JSON.stringify(good), "ru")).toEqual(good);
  });
  it("follows the phone's language the first time only", () => {
    expect(readSettings(null, "kk").lang).toBe("kk");
    expect(readSettings('{"lang":"ru"}', "kk").lang).toBe("ru");
  });
});

describe("Kazakh texts", () => {
  it("names every crop on offer", () => expect(CROPS.filter((c) => !DICTS.kk.crops[c.id])).toEqual([]));
});
