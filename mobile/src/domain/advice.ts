import { computeIrrigation, type IrrigationResult } from "@core/irrigation";
import { forAdvice, type SoilReading } from "@core/soil-reading";
import type { Crop } from "./crops";

/** Why nothing can be concluded from a reading. */
export type Trouble =
  /** The numbers cannot be from soil: say so instead of advising a flood. */
  | "notInSoil"
  /** The pH sensor sits at the end of its scale: a loose wire or no power, not soil. */
  | "fault"
  /** Moisture at the very top: the probe stands in water, or its wire is off. Both look the same from here. */
  | "tooWet";

export type Water = {
  kind: "water";
  /** For one watering, like `litresPerM2`. */
  litres: number;
  litresPerM2: number;
  times: number;
  hoursBetween: number;
  checkInHours: number;
  factors: Factor[];
};
export type Advice = { kind: Trouble } | { kind: "enough"; checkInHours: number; factors: Factor[] } | Water;

/** What else changed the figure or needs attention. Already counted in the litres. */
export type Factor = "tooAcid" | "tooAlkaline" | "salty";

/** In air the moisture probe reads about 0; no soil a crop stands in is that dry. */
const AIR_MOISTURE = 2;
/** The shortest time the shared schedule gives water to soak in. Measured sooner, the soil still looks dry. */
const SOAK_HOURS = 12;

export function trouble(r: SoilReading): Trouble | null {
  if (r.ph <= 0 || r.ph >= 14) return "fault";
  if (r.moist <= AIR_MOISTURE) return "notInSoil";
  return r.moist >= 100 ? "tooWet" : null;
}

export function advise(crop: Crop, measured: SoilReading, areaM2: number): Advice {
  const kind = trouble(measured);
  if (kind) return { kind };

  const reading = forAdvice(measured);
  const r: IrrigationResult = computeIrrigation({ crop, reading, areaM2 });
  const factors: Factor[] = [];
  if (reading.ph < crop.phMin) factors.push("tooAcid");
  if (reading.ph > crop.phMax) factors.push("tooAlkaline");
  if (reading.tds > crop.ecMax) factors.push("salty");

  if (r.eventsNeeded === 0) return { kind: "enough", checkInHours: r.nextCheckHours, factors };
  return {
    kind: "water",
    // The formula rounds to 5 litres, which on a small bed is a quarter of the answer or all of it
    litres: r.litresPerEvent >= 100 ? r.litresPerEvent : Math.max(1, Math.round(r.litresPerM2PerEvent * areaM2)),
    litresPerM2: r.litresPerM2PerEvent,
    times: r.eventsNeeded,
    hoursBetween: r.hoursBetweenEvents,
    checkInHours: r.eventsNeeded > 1 ? r.hoursBetweenEvents : Math.max(SOAK_HOURS, r.nextCheckHours),
    factors,
  };
}

/**
 * Keeps the figure still while the soil is the same: sensors tremble, and an answer that
 * changes while it is being read looks like a guess. Moves once the total is off by more than 5%.
 */
export function steady(shown: Advice, next: Advice): Advice {
  if (shown.kind !== next.kind) return next;
  if (!("factors" in shown) || !("factors" in next)) return shown;
  if (shown.factors.join() !== next.factors.join()) return next;
  if (shown.kind !== "water" || next.kind !== "water") return shown;
  const was = shown.litres * shown.times;
  return Math.abs(next.litres * next.times - was) > was * 0.05 ? next : shown;
}

/**
 * Three significant figures: the sensors are not good to the litre.
 */
export function roundLitres(n: number): number {
  if (n < 1000) return Math.round(n);
  const step = 10 ** (Math.floor(Math.log10(n)) - 2);
  return Math.round(n / step) * step;
}

/** The firmware sends exactly 0 when the temperature sensor is missing. */
export const hasTemperature = (r: SoilReading) => r.temp !== 0;
