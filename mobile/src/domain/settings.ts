import { LANGS, type Lang } from "@/i18n/dict";
import { isUsable, type PhCorrection } from "./ph-correction";

export type Settings = {
  lang: Lang;
  /** The plot the reading screen counts litres for. */
  plotId: string | null;
  lastAddress: string | null;
  phCorrection: PhCorrection | null;
};

/** Saved by an older or broken build? Keep what still makes sense, drop the rest. */
export function readSettings(json: string | null, deviceLang: string | undefined): Settings {
  const fallback: Settings = { lang: deviceLang === "kk" ? "kk" : "ru", plotId: null, lastAddress: null, phCorrection: null };
  let o: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(json ?? "{}");
    if (!parsed || typeof parsed !== "object") return fallback;
    o = parsed as Record<string, unknown>;
  } catch {
    return fallback;
  }
  const c = o.phCorrection as Partial<PhCorrection> | null | undefined;
  const correction = c && typeof c.shownAt7 === "number" && typeof c.shownAt4 === "number" ? { shownAt7: c.shownAt7, shownAt4: c.shownAt4 } : null;
  return {
    lang: LANGS.includes(o.lang as Lang) ? (o.lang as Lang) : fallback.lang,
    plotId: typeof o.plotId === "string" ? o.plotId : null,
    lastAddress: typeof o.lastAddress === "string" ? o.lastAddress : null,
    phCorrection: correction && isUsable(correction) ? correction : null,
  };
}
