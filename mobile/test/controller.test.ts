import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SoilReading } from "@core/soil-reading";
import { DeviceController } from "@/device/controller";
import type { SoilLink } from "@/device/link";

const soil: SoilReading = { temp: 18, ph: 6.6, tds: 480, moist: 42 };

function setup(found: string | null = "10.0.0.2") {
  let on: Parameters<SoilLink["open"]>[1] | null = null;
  const opened: string[] = [];
  const link: SoilLink = {
    find: vi.fn(async () => found),
    open: (address, handlers) => {
      opened.push(address);
      on = handlers;
      return () => void (on === handlers && (on = null));
    },
  };
  let last: string | null = null;
  const c = new DeviceController(link, { last: () => last, remember: (a) => void (last = a) });
  const talk = (ms: number, r = soil, every = 200) => {
    for (let t = 0; t < ms; t += every) {
      vi.advanceTimersByTime(every);
      on?.reading(r);
    }
  };
  return { c, link, opened, talk, last: () => last, close: () => on?.closed() };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("DeviceController", () => {
  it("finds a board, settles, then shows a reading and remembers the address", async () => {
    const s = setup();
    await s.c.find();
    expect(s.c.getState()).toEqual({ status: "connecting", address: "10.0.0.2" });
    s.talk(400);
    expect(s.c.getState()).toEqual({ status: "live", address: "10.0.0.2", reading: null });
    s.talk(1000);
    expect(s.c.getState()).toMatchObject({ status: "live", reading: soil });
    expect(s.last()).toBe("10.0.0.2");
  });

  it("drops the reading when the board goes silent, and comes back", async () => {
    const s = setup();
    await s.c.find();
    s.talk(2000);
    vi.advanceTimersByTime(4100);
    expect(s.c.getState()).toEqual({ status: "lost", address: "10.0.0.2" });
    vi.advanceTimersByTime(2000);
    s.talk(2000, { ...soil, moist: 60 });
    expect(s.c.getState()).toMatchObject({ status: "live", reading: { moist: 60 } });
  });

  it("waits for a slow board: ten seconds to greet, then a frame a second", async () => {
    const s = setup();
    await s.c.find();
    vi.advanceTimersByTime(10_000);
    expect(s.c.getState().status).toBe("connecting");
    s.talk(4500, soil, 900);
    expect(s.c.getState()).toMatchObject({ status: "live", reading: soil });
    expect(s.opened).toHaveLength(1);
  });

  it("keeps updating when the phone's clock jumps back", async () => {
    const s = setup();
    await s.c.find();
    s.talk(2000);
    vi.setSystemTime(Date.now() - 600_000);
    s.talk(8000, { ...soil, moist: 60 });
    expect(s.c.getState()).toMatchObject({ reading: { moist: 60 } });
  });

  it("searches again when the old address stays dead", async () => {
    const s = setup();
    await s.c.find();
    s.talk(1000);
    await vi.advanceTimersByTimeAsync(4000 + 2000 + 15_000 + 2000 + 100);
    expect(vi.mocked(s.link.find).mock.calls.length).toBeGreaterThan(1);
  });

  it("reports when there is no board, even if the search itself fails", async () => {
    const s = setup(null);
    await s.c.find();
    expect(s.c.getState().status).toBe("notFound");
    vi.mocked(s.link.find).mockRejectedValueOnce(new Error("no network"));
    await s.c.find();
    expect(s.c.getState().status).toBe("notFound");
  });

  it("stop wins over a search that finishes later", async () => {
    const s = setup();
    const search = s.c.find();
    s.c.stop();
    await search;
    expect(s.c.getState()).toEqual({ status: "idle" });
    expect(s.opened).toEqual([]);
  });

  it("says a typed address does not answer, and does not go looking for another board", async () => {
    const s = setup();
    s.c.connect("10.0.0.9");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.c.getState()).toEqual({ status: "noAnswer", address: "10.0.0.9" });
    expect(s.link.find).not.toHaveBeenCalled();
    s.c.connect("10.0.0.2");
    s.talk(2000);
    s.close();
    expect(s.c.getState().status).toBe("lost");
  });

  it("does not mix the old bed into the new one after a break", async () => {
    const s = setup();
    await s.c.find();
    s.talk(4000, { ...soil, moist: 20 });
    s.close();
    vi.advanceTimersByTime(2000);
    s.talk(900, { ...soil, moist: 60 });
    expect(s.c.getState()).toMatchObject({ reading: { moist: 60 } });
  });

  it("does not redraw the screen at every frame", async () => {
    const s = setup();
    await s.c.find();
    s.talk(2000);
    const seen = vi.fn();
    s.c.subscribe(seen);
    s.talk(5000);
    expect(seen.mock.calls.length).toBeLessThanOrEqual(10);
    expect(seen.mock.calls.length).toBeGreaterThan(4);
  });

  it("does nothing after stop", async () => {
    const s = setup();
    await s.c.find();
    s.talk(1000);
    s.close();
    s.c.stop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(s.c.getState()).toEqual({ status: "idle" });
    expect(s.opened).toHaveLength(1);
  });
});
