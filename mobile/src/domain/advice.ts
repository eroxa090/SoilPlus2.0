import { computeIrrigation, type IrrigationResult } from "@core/irrigation";
import type { SoilReading } from "@core/soil-reading";
import type { Crop } from "./crops";

export type Advice =
  /** The numbers cannot be from soil: say so instead of advising a flood. */
  | { kind: "notInSoil" }
  /** A sensor sits at the end of its scale: a loose wire or no power, not soil. */
  | { kind: "fault" }
  | { kind: "enough"; checkInHours: number; factors: Factor[] }
  | { kind: "water"; litres: number; litresPerM2: number; times: number; hoursBetween: number; checkInHours: number; factors: Factor[] };

/** What else changed the figure or needs attention. Already counted in the litres. */
export type Factor = "tooAcid" | "tooAlkaline" | "salty";

/** In air the moisture probe reads about 0; no soil a crop stands in is that dry. */
const AIR_MOISTURE = 2;

/** With the wiring dead the board still reports: 100% moisture and pH 0 or 14. */
const atRail = (r: SoilReading) => r.ph <= 0 || r.ph >= 14;

/** Can anything be concluded from this reading? */
export const isFromSoil = (r: SoilReading) => !atRail(r) && r.moist > AIR_MOISTURE;

export function advise(crop: Crop, reading: SoilReading, areaM2: number): Advice {
  if (atRail(reading)) return { kind: "fault" };
  if (reading.moist <= AIR_MOISTURE) return { kind: "notInSoil" };

  const r: IrrigationResult = computeIrrigation({ crop, reading, areaM2 });
  const factors: Factor[] = [];
  if (reading.ph < crop.phMin) factors.push("tooAcid");
  if (reading.ph > crop.phMax) factors.push("tooAlkaline");
  if (reading.tds > crop.ecMax) factors.push("salty");

  if (r.eventsNeeded === 0) return { kind: "enough", checkInHours: r.nextCheckHours, factors };
  return {
    kind: "water",
    litres: r.litresPerEvent,
    litresPerM2: r.litresPerM2PerEvent,
    times: r.eventsNeeded,
    hoursBetween: r.hoursBetweenEvents,
    checkInHours: r.nextCheckHours,
    factors,
  };
}

/**
 * Three significant figures: the sensors are not good to the litre, and a live
 * reading would otherwise keep the last digits spinning.
 */
export function roundLitres(n: number): number {
  if (n < 1000) return Math.round(n);
  const step = 10 ** (Math.floor(Math.log10(n)) - 2);
  return Math.round(n / step) * step;
}

/** The firmware sends exactly 0 when the temperature sensor is missing. */
export const hasTemperature = (r: SoilReading) => r.temp !== 0;
