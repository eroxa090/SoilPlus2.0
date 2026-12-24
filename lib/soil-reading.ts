/**
 * What the board says and how to read it. Pure functions with no browser or
 * React in them: the site (hooks/useSoilSocket.ts) and the phone app (mobile/)
 * both take their readings through here, so they always agree.
 */

export type SoilReading = {
  temp: number;
  ph: number;
  tds: number;
  moist: number;
};

/** The board broadcasts on this port, five times a second. */
export const BOARD_PORT = 81;

type RawReading = SoilReading & { fw?: unknown };

const isReading = (v: unknown): v is RawReading => {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    Number.isFinite(o.temp) &&
    Number.isFinite(o.ph) &&
    Number.isFinite(o.tds) &&
    Number.isFinite(o.moist)
  );
};

/**
 * Firmware before version 2 mirrored the pH scale around 7: it divided by
 * (V7 − V4) instead of (V4 − V7), so a pH-4 buffer read 10 and alkaline soil
 * read acidic. The error is an exact mirror (true pH = 14 − sent pH), so it
 * is undone here for boards that have not been reflashed. Version-2 boards
 * send `fw`, and their values pass through untouched.
 */
const correctLegacyPh = ({ temp, ph, tds, moist, fw }: RawReading): SoilReading => {
  const mirrored = !(typeof fw === "number" && fw >= 2);
  return { temp, ph: mirrored ? Math.round((14 - ph) * 100) / 100 : ph, tds, moist };
};

/** One frame from the board → a reading, or null for the greeting and anything malformed. */
export function parseFrame(frame: unknown): SoilReading | null {
  if (typeof frame !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(frame);
    return isReading(parsed) ? correctLegacyPh(parsed) : null;
  } catch {
    return null;
  }
}

/**
 * The pH probe is high-impedance and the ESP32 ADC picks up Wi-Fi noise, so
 * consecutive readings of a probe sitting still jump by ±0.2 pH; TDS and
 * moisture jitter the same way. A median of the last 25 readings (5 s at the board's 5 Hz
 * broadcast) drops the spikes; soil drifts far slower than that.
 */
export const MEDIAN_OF = 25;

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Keeps the last readings and answers with their median. Temperature is steady as it is.
 * `maxAgeMs` also drops readings by age: with its temperature sensor attached the board
 * manages about one frame a second, and 25 of those would mix two garden beds together.
 */
export function createSmoother({ maxAgeMs = Infinity, now = () => performance.now() }: { maxAgeMs?: number; now?: () => number } = {}) {
  let kept: { at: number; r: SoilReading }[] = [];
  return {
    next(r: SoilReading): SoilReading {
      const at = now();
      kept.push({ at, r });
      kept = kept.slice(-MEDIAN_OF).filter((k) => at - k.at <= maxAgeMs);
      const mid = (key: "ph" | "tds" | "moist") => median(kept.map((k) => k.r[key]));
      return { temp: r.temp, ph: Math.round(mid("ph") * 100) / 100, tds: Math.round(mid("tds")), moist: Math.round(mid("moist")) };
    },
    /** Another board, another soil: nothing of the old one may leak into the new median. */
    reset() {
      kept = [];
    },
  };
}
