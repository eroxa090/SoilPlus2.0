/**
 * Irrigation volume calculator.
 *
 * Formula from the SoilPlus research documentation (KazNIIZ methodology,
 * the Kostyakov irrigation-norm equation, FAO-56 single-event cap):
 *
 *   V = ΔW × НВ × D × ρ × S × K_pH × K_EC
 *
 *     ΔW   — moisture deficit as a fraction of field capacity:
 *            max(W_opt_mid − W_cur, 0) / 100. Both the crop optimum bands and
 *            the moisture reading are expressed in % of field capacity (% НВ),
 *            the way Russian/Kazakh agronomy states them (wheat 60–70 % НВ).
 *     НВ   — field capacity as gravimetric water content (kg water / kg soil),
 *            default 0.24 (loam / dark-chestnut soils of West Kazakhstan).
 *     D    — active root-layer depth (m)
 *     ρ    — bulk soil density (kg/m³), default 1400 (loam)
 *     S    — area in m²
 *     K_pH — 0.85 when pH is outside the band, else 1.0
 *     K_EC — 1.30 when EC exceeds band (flushing mode), else 1.0
 *
 *   ΔW × НВ is the gravimetric deficit, which is what the ρ term needs: it
 *   turns "kg of water per kg of soil" into kilograms of water ≈ litres.
 *   Multiplying the %-of-НВ gap by ρ directly (the previous version) skipped
 *   that conversion and overstated every norm by 1/НВ — about 4×, e.g. 395 L/m²
 *   instead of ~95 L/m² for wheat at 18 % НВ.
 *
 * We return richer output than a single number so the UI can explain *why*.
 */

/** Human-readable formula, shared by the calculator UI and the AI prompt. */
export const IRRIGATION_FORMULA = "V = ΔW × НВ × D × ρ × S × K_pH × K_EC";

/** Default field capacity, gravimetric (kg/kg) — loam, dark-chestnut soils. */
export const DEFAULT_FIELD_CAPACITY = 0.24;

import { type Crop } from "./crops";

export type Reading = {
  temp: number;
  ph: number;
  tds: number;   // µS/cm ≈ ppm
  moist: number; // %
};

export type IrrigationInput = {
  crop: Crop;
  reading: Reading;
  /** Area in square metres. */
  areaM2: number;
  /** Optional override, kg/m³. Defaults to 1400. */
  soilDensity?: number;
  /** Optional override, field capacity in kg/kg. Defaults to 0.24 (loam). */
  fieldCapacity?: number;
  /** Language of the human-readable reasons. Defaults to Russian. */
  lang?: "ru" | "en";
};

export type IrrigationResult = {
  /** Total litres needed to fill the deficit across the whole root zone. */
  litres: number;
  /** Per-hectare litres for comparison. */
  litresPerHa: number;
  /** The moisture deficit as a percentage point gap. */
  deficitPct: number;
  /** pH & EC correction coefficients applied. */
  kPh:  number;
  kEc:  number;
  /** Urgency bucket for the UI. */
  urgency: "none" | "low" | "medium" | "high" | "critical";
  /** Human-readable status reasons, in the requested language. */
  reasons: string[];
  /** Hours until the next sensor check. After a watering, never before the water has soaked in. */
  nextCheckHours: number;
  /* ---------- watering schedule (added) ---------- */
  /** How many separate waterings are needed to cover the deficit. */
  eventsNeeded: number;
  /** Litres to apply in a single watering event right now. */
  litresPerEvent: number;
  /** Same volume per m². */
  litresPerM2PerEvent: number;
  /** Hours to wait between successive waterings (water needs to soak in). */
  hoursBetweenEvents: number;
};

/**
 * Maximum sustainable single-irrigation depth (mm = L/m²).
 *
 * FAO-56 / KazNIIZ recommend keeping a single watering below ~30-40 mm to
 * avoid surface runoff and deep percolation past the root zone. We pick 35.
 */
const MAX_LITRES_PER_M2_PER_EVENT = 35;

/** The least time water needs to reach the roots and the probe; also the shortest break between waterings. */
const SOAK_HOURS = 12;

/**
 * Litres as they are poured: to 5 L, but to 1 L below 100, where 5 L is a
 * noticeable share of the answer (a 1 m² bed used to be told "0 L").
 */
const toPour = (n: number) => (n >= 100 ? Math.round(n / 5) * 5 : n > 1 ? Math.round(n) : Math.ceil(n));

export function computeIrrigation({
  crop,
  reading,
  areaM2,
  soilDensity = 1400,
  fieldCapacity = DEFAULT_FIELD_CAPACITY,
  lang = "ru",
}: IrrigationInput): IrrigationResult {
  const reasons: string[] = [];
  const ru = lang === "ru";
  const cropName = ru ? crop.nameRu : crop.name;

  // 1) Moisture deficit. deficitPct is in percentage points of field capacity;
  //    × fieldCapacity turns it into a gravimetric deficit (kg water / kg soil).
  const wOptMid = (crop.wOptMin + crop.wOptMax) / 2;
  const deficitPct = Math.max(wOptMid - reading.moist, 0);
  const deltaW = (deficitPct / 100) * fieldCapacity;

  // 2) pH correction
  let kPh = 1.0;
  if (reading.ph < crop.phMin) {
    kPh = 0.85;
    reasons.push(ru
      ? `Почва слишком кислая для культуры «${cropName}» (pH ${reading.ph.toFixed(2)}). Уменьшите объём на 15% и подумайте об известковании.`
      : `Soil is too acidic for ${cropName} (pH ${reading.ph.toFixed(2)}). Reduce volume by 15%; consider liming.`);
  } else if (reading.ph > crop.phMax) {
    kPh = 0.85;
    reasons.push(ru
      ? `Почва слишком щелочная для культуры «${cropName}» (pH ${reading.ph.toFixed(2)}). Уменьшите объём на 15% и подумайте о внесении серы.`
      : `Soil is too alkaline for ${cropName} (pH ${reading.ph.toFixed(2)}). Reduce volume by 15%; consider sulfur amendment.`);
  }

  // 3) EC / salinity correction
  let kEc = 1.0;
  if (reading.tds > crop.ecMax) {
    kEc = 1.3;
    reasons.push(ru
      ? `Засоление высокое (${reading.tds} ppm при максимуме ${crop.ecMax}). Дайте на 30% больше воды, чтобы промыть соли ниже корней.`
      : `Salinity high (${reading.tds} ppm vs. max ${crop.ecMax}). Apply 30% extra water to flush salts below the root zone.`);
  }

  // 4) Volume: V = ΔW × НВ × D × ρ × S × K_pH × K_EC  → kg ≈ L
  const litresRaw = deltaW * crop.rootDepth * soilDensity * areaM2 * kPh * kEc;
  const litres = toPour(litresRaw);
  const litresPerM2Total = areaM2 > 0 ? litresRaw / areaM2 : 0;

  // 5) Urgency
  let urgency: IrrigationResult["urgency"] = "none";
  if (deficitPct <= 1)       urgency = "none";
  else if (deficitPct <= 5)  urgency = "low";
  else if (deficitPct <= 15) urgency = "medium";
  else if (deficitPct <= 25) urgency = "high";
  else                        urgency = "critical";

  if (urgency === "none") {
    reasons.unshift(ru
      ? `Влажность в оптимуме (${crop.wOptMin}–${crop.wOptMax}% НВ) — поливать не нужно.`
      : `Moisture is within the optimum (${crop.wOptMin}–${crop.wOptMax}% of field capacity) — no watering needed.`);
  } else {
    reasons.unshift(ru
      ? `Дефицит влаги: ${deficitPct.toFixed(1)} п.п. от оптимума ${wOptMid}% НВ.`
      : `Moisture deficit: ${deficitPct.toFixed(1)} pp below the ${wOptMid}% field-capacity optimum.`);
  }

  // 6) Watering schedule. Cap a single event at 35 L/m² (FAO-56) — split into
  //    multiple events if the total deficit needs more.
  const eventsNeeded =
    urgency === "none"
      ? 0
      : Math.max(1, Math.ceil(litresPerM2Total / MAX_LITRES_PER_M2_PER_EVENT));
  const litresPerEvent =
    eventsNeeded > 0 ? toPour(litres / eventsNeeded) : 0;
  const litresPerM2PerEvent =
    eventsNeeded > 0 ? +(litresPerM2Total / eventsNeeded).toFixed(1) : 0;

  // Soak time between events: 24h normally, less when it's hot or critical.
  const hoursBetweenEvents =
    eventsNeeded <= 1
      ? 0
      : urgency === "critical"
        ? SOAK_HOURS
        : urgency === "high"
          ? 18
          : 24;

  if (eventsNeeded > 1) {
    reasons.push(ru
      ? `Полная норма ${litresPerM2Total.toFixed(0)} л/м² слишком велика для одного полива — разбейте на ${eventsNeeded} приёма по ${litresPerM2PerEvent} л/м² с интервалом ${hoursBetweenEvents} ч (вода должна впитаться в корневую зону).`
      : `The full ${litresPerM2Total.toFixed(0)} L/m² is too much for one watering — split it into ${eventsNeeded} rounds of ${litresPerM2PerEvent} L/m², ${hoursBetweenEvents} h apart, so the water soaks into the root zone.`,
    );
  } else if (eventsNeeded === 1) {
    reasons.push(ru
      ? `Полейте один раз: ${litresPerEvent.toLocaleString("ru-RU")} л на ваш участок (${litresPerM2PerEvent} л/м²).`
      : `Water once: ${litresPerEvent.toLocaleString("en-US")} L for your plot (${litresPerM2PerEvent} L/m²).`,
    );
  }

  // 7) Next sensor check: right before the next watering, or once a single one has soaked in.
  //    Measured sooner, the soil still reads dry and the farmer waters it twice.
  const nextCheckHours = eventsNeeded === 0 ? 24 : eventsNeeded > 1 ? hoursBetweenEvents : SOAK_HOURS;

  return {
    litres,
    litresPerHa: Math.round((litres / Math.max(areaM2, 1)) * 10000),
    deficitPct,
    kPh,
    kEc,
    urgency,
    reasons,
    nextCheckHours,
    eventsNeeded,
    litresPerEvent,
    litresPerM2PerEvent,
    hoursBetweenEvents,
  };
}

export const URGENCY_STYLE: Record<IrrigationResult["urgency"], { label: string; tone: "leaf" | "aqua" | "amber" | "red" | "ghost" }> = {
  none:     { label: "No action needed", tone: "leaf"  },
  low:      { label: "Light top-up",     tone: "aqua"  },
  medium:   { label: "Schedule today",   tone: "amber" },
  high:     { label: "Irrigate now",     tone: "amber" },
  critical: { label: "Drought stress",   tone: "red"   },
};
