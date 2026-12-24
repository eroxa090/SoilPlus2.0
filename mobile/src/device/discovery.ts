/**
 * The board has no name on the network, only an address the phone's hotspot
 * gave it, so the app tries the neighbours one by one.
 */

const PRIVATE = /^(10\.\d+|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+$/;

export const isIpv4 = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split(".").every((p) => Number(p) <= 255);

/** iPhone hotspots are always 172.20.10.1–14, Android before version 11 used 192.168.43.x. */
const IPHONE = "172.20.10";
const OLD_ANDROID = "192.168.43";

const range = (net: string, to: number) => Array.from({ length: to - 1 }, (_, i) => `${net}.${i + 2}`);

/**
 * Addresses worth trying, most likely first, none twice. `sure` means `own` really holds the
 * hotspot's network; without it the usual hotspot networks are tried as well.
 */
export function candidates(own: string[], last: string | null, sure: boolean): string[] {
  const list: string[] = [];
  if (last && isIpv4(last)) list.push(last);
  const nets = own.filter((ip) => PRIVATE.test(ip)).map((ip) => ip.split(".").slice(0, 3).join("."));
  for (const net of nets) list.push(...range(net, net === IPHONE ? 14 : 254));
  if (!sure && !nets.includes(IPHONE)) list.push(...range(IPHONE, 14));
  if (!sure && !nets.includes(OLD_ANDROID)) list.push(...range(OLD_ANDROID, 254));
  const mine = new Set(own);
  return [...new Set(list)].filter((ip) => !mine.has(ip));
}

/**
 * Tries addresses a few at a time and stops at the first one `probe` returns
 * something for. If two answer at once, the loser goes to `late` to be let go.
 */
export async function scan<T>(
  addresses: string[],
  probe: (address: string, signal: AbortSignal) => Promise<T | null>,
  { signal, parallel, late }: { signal: AbortSignal; parallel: number; late?(value: T): void },
): Promise<{ address: string; value: T } | null> {
  if (signal.aborted) return null;
  const stop = new AbortController();
  const abort = () => stop.abort();
  signal.addEventListener("abort", abort);
  let next = 0;
  let hit: { address: string; value: T } | null = null;
  const worker = async () => {
    while (!stop.signal.aborted && next < addresses.length) {
      const address = addresses[next++];
      const value = await probe(address, stop.signal).catch(() => null);
      if (value === null) continue;
      if (hit || signal.aborted) {
        late?.(value);
        continue;
      }
      hit = { address, value };
      stop.abort();
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, addresses.length) }, worker));
  signal.removeEventListener("abort", abort);
  return hit;
}
