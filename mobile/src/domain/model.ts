import type { SoilReading } from "@core/soil-reading";

export type AreaUnit = "sot" | "ha" | "m2";
export const UNIT_TO_M2: Record<AreaUnit, number> = { sot: 100, ha: 10_000, m2: 1 };

export type Plot = {
  id: string;
  name: string;
  cropId: string;
  area: number;
  unit: AreaUnit;
  createdAt: number;
};

/** A saved reading. Crop and litres are kept as they were that day, even if the plot changes later. */
export type Measurement = {
  id: string;
  plotId: string;
  at: number;
  cropId: string;
  reading: SoilReading;
  /** Litres for one watering; 0 when none was needed. */
  litres: number;
};

export const areaM2 = (p: Pick<Plot, "area" | "unit">) => p.area * UNIT_TO_M2[p.unit];

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Farmers write "12,5" as often as "12.5". Anything unusable is null, never a silent 0 or 1. */
export function parseArea(text: string): number | null {
  const v = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(v)) return null;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? n : null;
}
