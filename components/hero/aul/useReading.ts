"use client";

import { useSensor } from "@/components/SensorProvider";
import type { SoilReading } from "@/hooks/useSoilSocket";

/** The same sample the site has always shown while no board is connected. */
const SAMPLE: SoilReading = { moist: 57, ph: 6.52, tds: 412, temp: 18.4 };

export function useReading() {
  const { status, latest } = useSensor();
  const live = status === "connected" && !!latest;
  return { live, reading: live && latest ? latest : SAMPLE };
}
