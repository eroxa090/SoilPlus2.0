import { useCallback } from "react";
import { useSettings } from "@/app-state/settings";
import type { Crop } from "@/domain/crops";
import { DICTS } from "./dict";
import { formatNumber } from "./format";

export function useT() {
  const { lang } = useSettings().settings;
  const t = DICTS[lang];
  const num = useCallback((n: number, digits = 0, fixed = false) => formatNumber(n, digits, fixed), []);
  const cropName = useCallback((c: Crop) => t.crops[c.id] ?? c.nameRu, [t]);
  return { t, lang, num, cropName };
}
