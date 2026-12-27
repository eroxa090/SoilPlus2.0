import { BOARD_PORT, parseFrame } from "@core/soil-reading";
import { canAskPorts, isIphone, ownAddresses, portAnswers } from "../../modules/soil-net";
import { candidates, IPHONE_HOTSPOT, isIpv4, scan } from "./discovery";
import type { SoilLink } from "./link";
import { FIRST_FRAME_MS } from "./timing";

/** The board looks for the hotspot every 30 seconds and may miss once, so every address has to be asked again and again. */
export const SEARCH_MS = 75_000;
const PAUSE_MS = 2000;
/** Real boards are always on 81; the simulator cannot be without root. */
const PORT = Number(process.env.EXPO_PUBLIC_BOARD_PORT ?? BOARD_PORT);

const connect = (address: string) => new WebSocket(`ws://${address}:${PORT}/`);

/**
 * Lets go of a socket. On Android close() does nothing while a socket is still
 * connecting: it would open later with nobody listening and keep one of the
 * board's five places until the app is killed. So it closes itself on opening.
 */
function dispose(ws: WebSocket) {
  ws.onmessage = ws.onerror = ws.onclose = null;
  ws.onopen = () => ws.close();
  try {
    ws.close();
  } catch {
    // already closed
  }
}

/** A board is whoever sends a soil reading; an open port alone proves nothing. Resolves with the live socket. */
function meet(address: string, signal: AbortSignal): Promise<WebSocket | null> {
  return new Promise((resolve) => {
    let ws: WebSocket;
    try {
      ws = connect(address);
    } catch {
      return resolve(null);
    }
    const end = (met: boolean) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      if (met) ws.onmessage = ws.onerror = ws.onclose = null;
      else dispose(ws);
      resolve(met ? ws : null);
    };
    const stop = () => end(false);
    // An empty address fails by itself in a few seconds; only a slow board needs the whole wait.
    const timer = setTimeout(stop, FIRST_FRAME_MS);
    signal.addEventListener("abort", stop);
    ws.onmessage = (e) => {
      if (parseFrame(e.data)) end(true);
    };
    ws.onerror = stop;
    ws.onclose = stop;
  });
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", end);
      resolve();
    };
    const timer = setTimeout(end, ms);
    signal.addEventListener("abort", end);
  });

/** The socket a search ended with. Greeting the board takes it up to ten seconds, so it is not thrown away. */
let found: { address: string; ws: WebSocket } | null = null;
const dropFound = () => {
  if (found) dispose(found.ws);
  found = null;
};

export const wifiLink: SoilLink = {
  async find({ lastAddress, signal, onProgress }) {
    dropFound();
    if (signal.aborted) return null;
    const over = new AbortController();
    const end = () => over.abort();
    signal.addEventListener("abort", end);
    const deadline = setTimeout(end, SEARCH_MS);
    const start = performance.now();
    const ticker = setInterval(() => onProgress(Math.min(1, (performance.now() - start) / SEARCH_MS)), 1000);

    /** The first board met ends the search; one that answers a moment later is let go. */
    const take = (address: string, ws: WebSocket) => {
      if (found || over.signal.aborted) return dispose(ws);
      found = { address, ws };
      end();
    };
    // Without the native module an empty address cannot be told from a slow board and takes the whole
    // wait. So the few likely ones get a loop each instead of queueing behind hundreds of empty ones.
    const likely = canAskPorts ? [] : [...new Set([...(lastAddress && isIpv4(lastAddress) ? [lastAddress] : []), ...IPHONE_HOTSPOT])];
    const insist = async (address: string) => {
      while (!over.signal.aborted) {
        const ws = await meet(address, over.signal);
        if (ws) take(address, ws);
        else await wait(PAUSE_MS, over.signal);
      }
    };
    const sweep = async () => {
      while (!over.signal.aborted) {
        // read again each time: the farmer may only now be turning the hotspot on
        const own = await ownAddresses();
        const list = candidates(own, lastAddress, isIphone || (canAskPorts && own.length > 0)).filter((ip) => !likely.includes(ip));
        const hit = await scan(
          list,
          async (address, stop) => ((await portAnswers(address, PORT)) && !stop.aborted ? meet(address, stop) : null),
          { signal: over.signal, parallel: canAskPorts ? 48 : 64, late: dispose },
        );
        if (hit) take(hit.address, hit.value);
        else await wait(PAUSE_MS, over.signal);
      }
    };
    try {
      await Promise.all([sweep(), ...likely.map(insist)]);
      if (signal.aborted) dropFound();
      return found?.address ?? null;
    } finally {
      clearTimeout(deadline);
      clearInterval(ticker);
      signal.removeEventListener("abort", end);
    }
  },

  open(address, on) {
    let ws: WebSocket;
    if (found?.address === address && found.ws.readyState === WebSocket.OPEN) {
      ws = found.ws;
      found = null;
    } else {
      dropFound();
      ws = connect(address);
    }
    ws.onmessage = (e) => {
      const reading = parseFrame(e.data);
      if (reading) on.reading(reading);
    };
    const closed = () => {
      dispose(ws);
      on.closed();
    };
    ws.onerror = closed;
    ws.onclose = closed;
    return () => dispose(ws);
  },
};
