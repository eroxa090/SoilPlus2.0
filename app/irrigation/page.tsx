"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Leaf, Radio } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useLang } from "@/components/LanguageProvider";
import BandRow from "@/components/ui/BandRow";
import PageHeader from "@/components/PageHeader";
import { AnimatedNumber, Reveal } from "@/components/motion/Motion";
import { CROPS, type Crop } from "@/lib/crops";
import { computeIrrigation, URGENCY_STYLE } from "@/lib/irrigation";
import { forAdvice } from "@/lib/soil-reading";
import { IRRIGATION } from "@/lib/i18n/pages/irrigation";

type AreaUnit = "m2" | "ha" | "sot";

const UNIT_TO_M2: Record<AreaUnit, number> = {
  m2: 1,
  sot: 100,
  ha: 10_000,
};

/**
 * Area as typed: farmers write "12,5" as often as "12.5". A number input
 * silently turns "12,5" into "" (then the result was for 1 m²), so the field
 * is text and we parse both separators. Anything unusable → 0 (no area).
 */
function parseArea(text: string): number {
  const v = text.trim().replace(",", ".");
  if (!/^\d*\.?\d*$/.test(v)) return 0;
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Mock reading used when not connected — lets the farmer preview the math.
 *  Module-level so the result memo below doesn't recompute every render. */
const FALLBACK_READING = { temp: 18, ph: 6.6, tds: 480, moist: 42 };

export default function IrrigationPage() {
  const { latest, status } = useSensor();
  const { lang } = useLang();
  const t = IRRIGATION[lang];
  const locale = lang === "ru" ? "ru-RU" : "en-US";

  const [cropId, setCropId] = useState<string>("wheat");
  const [areaText, setAreaText] = useState("100");
  const area = parseArea(areaText);
  const hasArea = area > 0;
  const [unit, setUnit] = useState<AreaUnit>("sot");

  // Persist choices
  useEffect(() => {
    const saved = window.localStorage.getItem("soilplus.irrigation");
    if (saved) {
      try {
        const o = JSON.parse(saved) as { cropId?: string; area?: number; unit?: AreaUnit };
        if (o.cropId) setCropId(o.cropId);
        if (o.area)   setAreaText(String(o.area));
        if (o.unit)   setUnit(o.unit);
      } catch {}
    }
  }, []);
  useEffect(() => {
    // Keep the last usable area while the field is being retyped.
    if (!hasArea) return;
    window.localStorage.setItem(
      "soilplus.irrigation",
      JSON.stringify({ cropId, area, unit }),
    );
  }, [cropId, area, unit, hasArea]);

  const crop = useMemo<Crop>(
    () => CROPS.find((c) => c.id === cropId) ?? CROPS[0],
    [cropId],
  );
  const cropName = lang === "ru" ? crop.nameRu : crop.name;

  const areaM2 = area * UNIT_TO_M2[unit];

  const reading = latest ?? FALLBACK_READING;
  const isLive = Boolean(latest) && status === "connected";

  const result = useMemo(
    () =>
      computeIrrigation({
        crop,
        reading: forAdvice(reading),
        areaM2: Math.max(areaM2, 1),
        lang,
      }),
    [crop, reading, areaM2, lang],
  );

  const tone = URGENCY_STYLE[result.urgency].tone;
  const fmt = (n: number) => n.toLocaleString(locale);
  // Litres to 3 significant figures: the sensors aren't good to the litre on a
  // hectare, and a live reading would otherwise keep the last digits spinning.
  const sig3 = (n: number) => {
    if (n < 1000) return Math.round(n);
    const step = 10 ** (Math.floor(Math.log10(n)) - 2);
    return Math.round(n / step) * step;
  };
  const fmtL = (n: number) => fmt(sig3(n));

  // Each reading against its crop band, on its own scale
  const rows: { metric: string; value: number; band: [number, number]; unit: string; digits: number }[] = [
    { metric: t.metrics.moist, value: reading.moist, band: [crop.wOptMin, crop.wOptMax], unit: "%",   digits: 0 },
    { metric: t.metrics.ph,    value: reading.ph,    band: [crop.phMin, crop.phMax],     unit: "",    digits: 2 },
    { metric: t.metrics.tds,   value: reading.tds,   band: [0, crop.ecMax],              unit: "ppm", digits: 0 },
    { metric: t.metrics.temp,  value: reading.temp,  band: [crop.tOptMin, crop.tOptMax], unit: "°C",  digits: 1 },
  ];

  const none = result.eventsNeeded === 0;

  return (
    <main className="wrap pb-20">
      <PageHeader
        place="irrigation"
        title={t.title}
        lead={t.lead}
        aside={
          !isLive && (
            <Link href="/connect" className="btn btn-felt">
              <Radio className="h-4 w-4" strokeWidth={2.5} />
              {t.connectLive}
            </Link>
          )
        }
      />

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* =================================== Left column — inputs + chart */}
        <div className="space-y-6">
          {/* Crop picker — seed packets */}
          <Reveal className="card p-6 sm:p-7">
            <p className="label-eyebrow">{t.step1}</p>
            <h2 className="mt-1 text-[32px]">{t.step1Title}</h2>

            <div className="mt-5 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
              {CROPS.map((c) => {
                const active = c.id === cropId;
                return (
                  <button
                    key={c.id}
                    onClick={() => setCropId(c.id)}
                    aria-pressed={active}
                    className={`relative flex min-h-[72px] flex-col justify-center rounded-md px-3.5 py-2 text-left transition-colors duration-200 ${
                      active ? "text-[#FBF4E6]" : "hover:bg-paper"
                    }`}
                  >
                    {/* the choice slides from crop to crop */}
                    {active && (
                      <motion.span
                        layoutId="crop-pick"
                        aria-hidden
                        className="absolute inset-0 rounded-md bg-ink-900"
                        transition={{ type: "spring", bounce: 0.16, visualDuration: 0.35 }}
                      />
                    )}
                    <span className="relative text-xl font-extrabold leading-tight">{lang === "ru" ? c.nameRu : c.name}</span>
                    <span className={`relative text-sm leading-tight ${active ? "text-[#E6DAC5]" : "text-ink-500"}`}>
                      {lang === "ru" ? c.name : c.nameRu}
                    </span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.p
                key={crop.id + lang}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="mt-5 max-w-[44em] text-ink-700"
              >
                {lang === "ru" ? crop.noteRu : crop.note}
              </motion.p>
            </AnimatePresence>
          </Reveal>

          {/* Area */}
          <Reveal delay={0.05} className="card p-6 sm:p-7">
            <p className="label-eyebrow">{t.step2}</p>
            <h2 className="mt-1 text-[32px]">{t.step2Title}</h2>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={areaText}
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={t.step2Title}
                  aria-invalid={!hasArea}
                  onChange={(e) => setAreaText(e.target.value.replace(/[^\d.,]/g, ""))}
                  className={`input border pr-16 font-mono text-2xl ${hasArea ? "" : "border-amber-500"}`}
                />
                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center font-mono text-sm text-ink-400">
                  {t.units[unit]}
                </span>
              </div>
              <div className="inline-flex self-start rounded-md bg-paper-alt p-1 sm:self-stretch">
                {(["m2", "sot", "ha"] as AreaUnit[]).map((u) => (
                  <button
                    key={u}
                    onClick={() => setUnit(u)}
                    aria-pressed={u === unit}
                    className={`relative min-h-[44px] rounded-md px-5 font-bold transition-colors ${
                      u === unit ? "text-[#FBF4E6]" : "text-ink-700 hover:text-ink-900"
                    }`}
                  >
                    {u === unit && (
                      <motion.span
                        layoutId="unit-pill"
                        className="absolute inset-0 rounded-md bg-ink-900"
                        transition={{ type: "spring", stiffness: 500, damping: 35 }}
                      />
                    )}
                    <span className="relative">{t.units[u]}</span>
                  </button>
                ))}
              </div>
            </div>

            {hasArea ? (
              <p className="mt-3 text-ink-500">
                {t.equivalent(fmt(areaM2), (areaM2 / 10_000).toLocaleString(locale, { maximumFractionDigits: 3 }))}
              </p>
            ) : (
              <p className="mt-3 text-amber-600">{t.areaHint}</p>
            )}
          </Reveal>

          {/* Live vs. crop band */}
          <Reveal delay={0.1} className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="label-eyebrow">{t.step3}</p>
                <h2 className="mt-1 text-[32px]">{t.step3Title(cropName)}</h2>
              </div>
              {!isLive && <span className="chip chip-amber">{t.preview}</span>}
            </div>

            <div className="mt-7 grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {rows.map((m) => (
                <BandRow key={m.metric} label={m.metric} ideal={t.band} unit={m.unit} digits={m.digits} value={m.value} band={m.band} locale={locale} />
              ))}
            </div>
          </Reveal>
        </div>

        {/* =================================== Right column — the answer */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal className="rounded-lg bg-ink-900 p-6 text-[#FBF4E6] sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[28px]">{t.resultTitle}</h2>
              <AnimatePresence mode="wait">
                <motion.span
                  key={result.urgency}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`chip ${
                    tone === "leaf" ? "chip-leaf"
                    : tone === "aqua" ? "chip-aqua"
                    : tone === "red" ? "bg-ember-500 text-white"
                    : "chip-amber"
                  }`}
                >
                  {t.urgency[result.urgency]}
                </motion.span>
              </AnimatePresence>
            </div>
            <p className="mt-1 text-[#E6DAC5]">{t.resultFor(cropName, hasArea ? `${fmt(area)} ${t.units[unit]}` : "—")}</p>

            {!hasArea ? (
              <p className="py-14 text-2xl font-bold leading-snug">{t.areaHint}</p>
            ) : (
              <>
                {/* Litres for ONE watering event right now */}
                <p className="mt-9 text-[#E6DAC5]">{none ? t.noWatering : t.thisWatering}</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
                  <AnimatedNumber
                    value={none ? 0 : sig3(result.litresPerEvent)}
                    locale={locale}
                    className="text-[clamp(60px,6.4vw,104px)] font-extrabold leading-[0.95] tracking-[-0.035em]"
                  />
                  <span className="text-2xl font-bold">{t.litres}</span>
                </p>
                {!none && <p className="mt-1 text-[#E6DAC5]">{t.perM2(result.litresPerM2PerEvent)}</p>}

                {/* Water gauge: soil moisture now against the crop's norm */}
                <div className="mt-8">
                  <div className="flex justify-between gap-4">
                    <span className="font-bold">{t.metrics.moist} {reading.moist}%</span>
                    <span className="text-[#E6DAC5]">{t.band} {crop.wOptMin}–{crop.wOptMax}%</span>
                  </div>
                  <div className="relative mt-2 h-4 overflow-hidden rounded-full bg-[#FBF4E6]/15">
                    <motion.div
                      aria-hidden
                      className="absolute inset-0 bg-leaf-300/60"
                      initial={false}
                      animate={{ clipPath: `inset(0 ${100 - crop.wOptMax}% 0 ${crop.wOptMin}%)` }}
                      transition={{ type: "spring", bounce: 0.15, visualDuration: 0.5 }}
                    />
                    <motion.div
                      aria-hidden
                      className="absolute inset-y-0 left-0 w-full bg-[#7FB4C2]"
                      style={{ originX: 0 }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.min(Math.max(reading.moist, 0), 100) / 100 }}
                      transition={{ type: "spring", bounce: 0.2, visualDuration: 0.8, delay: 0.3 }}
                    />
                  </div>
                </div>

                <dl className="mt-8 grid grid-cols-2 gap-x-6 border-t border-[#FBF4E6]/20">
                  {[
                    [t.m.events, none ? "—" : `${result.eventsNeeded}×`],
                    [t.m.season, `${fmtL(result.litres)} ${t.l}`],
                    [t.m.between, result.hoursBetweenEvents > 0 ? `${result.hoursBetweenEvents} ${t.h}` : "—"],
                    [t.m.check, `${result.nextCheckHours} ${t.h}`],
                  ].map(([k, v]) => (
                    <div key={k} className="border-b border-[#FBF4E6]/20 py-3">
                      <dt className="text-sm text-[#E6DAC5]">{k}</dt>
                      <dd className="font-mono text-[22px] font-extrabold">{v}</dd>
                    </div>
                  ))}
                </dl>

                {result.eventsNeeded === 1 && <p className="mt-6">{t.once(result.nextCheckHours)}</p>}
                {result.eventsNeeded > 1 && (
                  <p className="mt-6">
                    <b>{t.planTitle}.</b>{" "}
                    {t.plan(
                      fmtL(result.litresPerEvent),
                      result.litresPerM2PerEvent,
                      result.hoursBetweenEvents,
                      result.eventsNeeded - 1,
                    )}
                  </p>
                )}
              </>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/chat" className="btn btn-felt flex-1">{t.ask}</Link>
              <Link href="/dashboard" className="btn btn-line flex-1">{t.telemetry}</Link>
            </div>
          </Reveal>

          {/* Why this much */}
          <section className="card mt-6 p-6 sm:p-7">
            <h2 className="text-2xl">{t.notes}</h2>
            <ul className="mt-4 space-y-3">
              {result.reasons.map((r, i) => (
                <li key={r} className="flex gap-3 text-ink-700">
                  {i === 0 && result.urgency === "none" ? (
                    <CheckCircle2 aria-hidden className="mt-1 h-5 w-5 shrink-0 text-leaf-600" strokeWidth={2.2} />
                  ) : i === 0 ? (
                    <AlertCircle aria-hidden className="mt-1 h-5 w-5 shrink-0 text-ember-500" strokeWidth={2.2} />
                  ) : (
                    <Leaf aria-hidden className="mt-1 h-5 w-5 shrink-0 text-leaf-600" strokeWidth={2.2} />
                  )}
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {(result.kPh !== 1 || result.kEc !== 1) && (
              <p className="mt-4 text-ink-700">
                K<sub>pH</sub> = {result.kPh.toFixed(2)}, K<sub>EC</sub> = {result.kEc.toFixed(2)}
              </p>
            )}
            <p className="mt-5 border-t border-ink-900/15 pt-4 text-sm text-ink-500">{t.formula}</p>
          </section>
        </div>
      </div>
    </main>
  );
}
