import { describe, expect, it, vi } from "vitest";
import { computeIrrigation } from "@core/irrigation";
import { createSmoother, parseFrame } from "@core/soil-reading";
import { advise, isFromSoil, roundLitres } from "@/domain/advice";
import { CROPS, getCrop } from "@/domain/crops";
import { parseArea } from "@/domain/model";
import { correctPh, isUsable } from "@/domain/ph-correction";
import { candidates, scan } from "@/device/discovery";
import { DICTS } from "@/i18n/dict";
import { formatNumber } from "@/i18n/format";
import { readSettings } from "@/domain/settings";

const wheat = getCrop("wheat")!;
const soil = { temp: 18, ph: 6.6, tds: 480, moist: 42 };

describe("board frames", () => {
  it("un-mirrors pH from old firmware and leaves new firmware alone", () => {
    expect(parseFrame('{"temp":18,"ph":10,"tds":400,"moist":50}')?.ph).toBe(4);
    expect(parseFrame('{"temp":18,"ph":6.4,"tds":400,"moist":50,"fw":2}')?.ph).toBe(6.4);
  });
  it("ignores the greeting and broken frames", () => {
    for (const f of ['{"hello":"SoilPlus online"}', "not json", '{"temp":null,"ph":6,"tds":1,"moist":1}', new ArrayBuffer(2)]) expect(parseFrame(f)).toBeNull();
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
    expect([dead, { ...soil, moist: 0 }, soil].map(isFromSoil)).toEqual([false, false, true]);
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
  it.each([[232000, 0, "232\u00a0000"], [1500, 0, "1500"], [6.4, 2, "6,4"], [-0.04, 1, "0"], [-3.5, 1, "−3,5"], [100, 0, "100"]])("%s", (n, d, s) => expect(formatNumber(n, d)).toBe(s));
});

describe("settings from the phone", () => {
  it("survives rubbish", () => {
    for (const bad of [null, "", "{", "null", "[]", '{"lang":"xx","plotId":5,"phCorrection":{"shownAt7":7,"shownAt4":6.9}}'])
      expect(readSettings(bad, "ru")).toEqual({ lang: "ru", plotId: null, lastAddress: null, phCorrection: null });
  });
  it("follows the phone's language the first time only", () => {
    expect(readSettings(null, "kk").lang).toBe("kk");
    expect(readSettings('{"lang":"ru"}', "kk").lang).toBe("ru");
  });
});

describe("Kazakh texts", () => {
  it("names every crop on offer", () => expect(CROPS.filter((c) => !DICTS.kk.crops[c.id])).toEqual([]));
});
