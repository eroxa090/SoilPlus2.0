import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({ canAskPorts: false, isIphone: true, own: ["172.20.10.1"] as string[], portAnswers: async (_host: string) => true }));
vi.mock("../modules/soil-net", () => ({
  get canAskPorts() { return phone.canAskPorts; },
  get isIphone() { return phone.isIphone; },
  ownAddresses: async () => phone.own,
  portAnswers: (host: string) => phone.portAnswers(host),
}));
const { SEARCH_MS, wifiLink } = await import("@/device/wifi-link");

const FRAME = '{"temp":18,"ph":6.6,"tds":480,"moist":42,"fw":2}';

/** Who is on the network and from what moment. Anyone else is silence: the connection just hangs, as it does in life. */
type Host = { from: number; says: string; greetsIn?: number };
let hosts: Record<string, Host> = {};
let sockets: FakeSocket[] = [];
let started = 0;

/** Like React Native's on Android: close() does nothing while still connecting. */
class FakeSocket {
  static OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(readonly url: string) {
    sockets.push(this);
    const host = hosts[url.split("/")[2].split(":")[0]];
    if (!host || Date.now() - started < host.from) return;
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
      setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: host.says }), 100);
    }, host.greetsIn ?? 0);
  }
  close() {
    if (this.readyState === 1) this.readyState = 3;
  }
}
const open = () => sockets.filter((s) => s.readyState === 1);

function search(lastAddress: string | null = null) {
  const stop = new AbortController();
  let result: string | null | undefined;
  let at = 0;
  const progress: number[] = [];
  void wifiLink.find({ lastAddress, signal: stop.signal, onProgress: (p) => void progress.push(p) }).then((r) => ((result = r), (at = Date.now() - started)));
  return { stop, progress, result: () => result, at: () => at };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  Object.assign(phone, { canAskPorts: false, isIphone: true, own: ["172.20.10.1"], portAnswers: async () => true });
  hosts = {};
  sockets = [];
  started = Date.now();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("looking for the board over Wi-Fi", () => {
  it.each([0, 10_000, 20_000, 31_000])("on an iPhone finds a slow board that joins after %i ms", async (from) => {
    hosts["172.20.10.3"] = { from, says: FRAME, greetsIn: 9000 };
    const s = search();
    await vi.advanceTimersByTimeAsync(SEARCH_MS);
    expect(s.result()).toBe("172.20.10.3");
    expect(open()).toHaveLength(1);
  });

  it("comes back to the last address however many empty ones there are", async () => {
    Object.assign(phone, { isIphone: false, own: [] });
    hosts["192.168.77.9"] = { from: 25_000, says: FRAME };
    const s = search("192.168.77.9");
    await vi.advanceTimersByTimeAsync(SEARCH_MS);
    expect(s.result()).toBe("192.168.77.9");
  });

  it("gives up on time, and the bar is full only then", async () => {
    const s = search();
    await vi.advanceTimersByTimeAsync(SEARCH_MS - 1000);
    expect(s.result()).toBeUndefined();
    expect(Math.max(...s.progress)).toBeLessThan(1);
    await vi.advanceTimersByTimeAsync(1500);
    expect(s.result()).toBeNull();
    expect(s.at()).toBeLessThanOrEqual(SEARCH_MS + 100);
  });

  it("takes no other server for a board, and leaves no socket behind", async () => {
    hosts["172.20.10.4"] = { from: 0, says: '{"hello":"printer"}' };
    const s = search();
    await vi.advanceTimersByTimeAsync(SEARCH_MS + 1000);
    expect(s.result()).toBeNull();
    expect(open()).toEqual([]);
  });

  it("closes a socket that opens after the search was stopped", async () => {
    hosts["172.20.10.3"] = { from: 0, says: FRAME, greetsIn: 5000 };
    const s = search();
    await vi.advanceTimersByTimeAsync(1000);
    s.stop.abort();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.result()).toBeNull();
    expect(open()).toEqual([]);
  });

  it("on Android asks the port first, and the usual networks when the phone will not name its own", async () => {
    Object.assign(phone, { canAskPorts: true, isIphone: false, own: [], portAnswers: async (h: string) => h === "192.168.43.120" });
    hosts["192.168.43.120"] = { from: 0, says: FRAME };
    const s = search();
    await vi.advanceTimersByTimeAsync(5000);
    expect(s.result()).toBe("192.168.43.120");
    expect(sockets).toHaveLength(1);
  });

  it("hands the socket over instead of greeting the board twice", async () => {
    hosts["172.20.10.3"] = { from: 0, says: FRAME };
    const s = search();
    await vi.advanceTimersByTimeAsync(1000);
    const before = sockets.length;
    const reading = vi.fn();
    const close = wifiLink.open(s.result()!, { reading, closed: () => {} });
    expect(sockets).toHaveLength(before);
    open()[0].onmessage?.({ data: FRAME });
    expect(reading).toHaveBeenCalledWith({ temp: 18, ph: 6.6, tds: 480, moist: 42 });
    close();
    expect(open()).toEqual([]);
  });
});
