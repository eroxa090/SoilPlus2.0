"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Apple, Flower2, Loader2, Mountain, Sparkles, TreeDeciduous, WifiOff } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useLang } from "@/components/LanguageProvider";
import BandRow from "@/components/ui/BandRow";
import PageHeader from "@/components/PageHeader";
import { CountUp, Reveal, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { HERITAGE } from "@/lib/i18n/pages/heritage";

type PlantId = "aport" | "tulip" | "saxaul";

type Plant = {
  id: PlantId;
  /** English name — the analyze API keys its plant profiles by it. */
  name: string;
  latin: string;
  icon: typeof Apple;
  bands: {
    temp: [number, number];
    ph: [number, number];
    tds: [number, number];
    moist: [number, number];
  };
};

const PLANTS: Plant[] = [
  {
    id: "aport",
    name: "Almaty Aport Apple",
    latin: "Malus domestica 'Aport'",
    icon: Apple,
    bands: { temp: [12, 22], ph: [6.0, 7.0], tds: [300, 900], moist: [40, 65] },
  },
  {
    id: "tulip",
    name: "Greig's Tulip",
    latin: "Tulipa greigii",
    icon: Flower2,
    bands: { temp: [8, 18], ph: [6.5, 7.5], tds: [150, 600], moist: [25, 45] },
  },
  {
    id: "saxaul",
    name: "Saxaul Tree",
    latin: "Haloxylon aphyllum",
    icon: TreeDeciduous,
    bands: { temp: [15, 35], ph: [7.5, 9.0], tds: [800, 2500], moist: [8, 25] },
  },
];

const FALLBACK = { temp: 18, ph: 6.6, tds: 480, moist: 42 };

type AnalysisResult = {
  score: number;
  verdict: string;
  model: string;
  parts: { temp: number; ph: number; tds: number; moist: number };
};

export default function HeritagePage() {
  const { latest, status } = useSensor();
  const { lang } = useLang();
  const t = HERITAGE[lang];
  const reading = latest ?? FALLBACK;

  const [selected, setSelected] = useState<Plant>(PLANTS[0]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const quick = useMemo(() => quickScore(reading, selected), [reading, selected]);
  const sel = t.plants[selected.id];

  async function analyze() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reading,
          plant: {
            id: selected.id,
            name: selected.name,
            nameRu: HERITAGE.ru.plants[selected.id].name,
            latin: selected.latin,
            story: sel.story,
          },
          lang,
        }),
      });
      const json = (await res.json()) as AnalysisResult & { error?: string };
      if (!res.ok) throw new Error(json.error ?? t.failed);
      setResult(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.failed);
    } finally {
      setLoading(false);
    }
  }

  const live = status === "connected";

  return (
    <main className="wrap pb-20">
      <PageHeader
        place="heritage"
        title={t.title}
        lead={t.lead}
        aside={
          <span className={`chip ${live ? "chip-leaf" : "chip-ghost"}`}>
            {live ? (
              <>
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inset-0 animate-ping rounded-full bg-leaf-500/70" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-leaf-500" />
                </span>
                {t.live}
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" /> {t.demo}
              </>
            )}
          </span>
        }
      />

      {/* Plant selector — three heritage specimens */}
      <StaggerList className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {PLANTS.map((p) => {
          const active = selected.id === p.id;
          const Icon = p.icon;
          const pt = t.plants[p.id];
          return (
            <StaggerItem key={p.id} className="relative">
              <button
                onClick={() => {
                  setSelected(p);
                  setResult(null);
                }}
                aria-pressed={active}
                className="card card-press relative flex h-full w-full flex-col p-6 text-left"
              >
                {active && (
                  <motion.span
                    layoutId="heritage-pick"
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-lg ring-[3px] ring-ember-500"
                    transition={{ type: "spring", bounce: 0.18, visualDuration: 0.4 }}
                  />
                )}
                <Icon aria-hidden className={`h-8 w-8 transition-colors ${active ? "text-ember-500" : "text-leaf-600"}`} strokeWidth={1.8} />
                <span className="mt-4 text-[28px] font-extrabold leading-none">{pt.name}</span>
                <em className="mt-1 text-ink-500">{p.latin}</em>
                <span className="mt-4 block text-ink-700">{pt.story}</span>
                <span className="mt-auto flex items-start gap-2 pt-5 text-sm text-ink-500">
                  <Mountain aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> {pt.place}
                </span>
              </button>
            </StaggerItem>
          );
        })}
      </StaggerList>

      {/* Analysis */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr]">
        {/* Left: bands vs reading */}
        <Reveal className="card p-7 sm:p-8">
          <p className="label-eyebrow">{t.proximity}</p>
          <div className="mt-5 space-y-5">
            {(["temp", "ph", "tds", "moist"] as const).map((k) => (
              <BandRow
                key={k}
                label={t.metrics[k]}
                ideal={t.ideal}
                unit={k === "temp" ? "°C" : k === "tds" ? "ppm" : k === "moist" ? "%" : ""}
                digits={k === "ph" ? 2 : k === "tds" ? 0 : 1}
                value={reading[k]}
                band={selected.bands[k]}
                locale={lang === "ru" ? "ru-RU" : "en-US"}
                note={`${Math.round(quick.parts[k])} / 100`}
              />
            ))}
          </div>

          <div className="my-7 border-t border-ink-900/15" />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="label-eyebrow">{t.baseline}</p>
              <p className="mt-2 text-6xl font-extrabold leading-none">
                {quick.score}
                <span className="ml-1 text-lg font-normal text-ink-400">/ 100</span>
              </p>
              <p className="mt-2 text-sm text-ink-500">{t.baselineHint}</p>
            </div>
            <button onClick={analyze} disabled={loading} className="btn btn-ember px-5 py-3 disabled:opacity-50">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> {t.analysing}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" strokeWidth={2.5} /> {t.run}
                </>
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-ember-600">
              <AlertCircle className="h-4 w-4" /> {error}
            </p>
          )}
        </Reveal>

        {/* Right: verdict */}
        <Reveal delay={0.1} className="flex flex-col rounded-lg bg-ink-900 text-[#FBF4E6]">
          <p className="px-7 pt-7 font-bold text-[#E6DAC5] sm:px-8 sm:pt-8">{t.verdict}</p>
          <div className="flex-1 px-7 pb-8 pt-5 sm:px-8">
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <div className="flex items-baseline gap-4">
                    <span className="text-8xl font-extrabold leading-none tracking-[-0.03em]">
                      <CountUp value={String(result.score)} />
                    </span>
                    <span className="text-[#E6DAC5]">/ 100 · {result.model}</span>
                  </div>
                  <p className="mt-6 text-[22px] leading-snug">{result.verdict}</p>
                  <div className="mt-7 flex flex-wrap gap-2">
                    <Link href="/chat" className="btn btn-felt">{t.askNext}</Link>
                    <Link href="/irrigation" className="btn btn-line">{t.irrigation}</Link>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="idle" exit={{ opacity: 0 }} className="flex flex-col items-start gap-4">
                  <p className="text-[34px] font-extrabold leading-tight">{t.ready}</p>
                  <p className="text-[#E6DAC5]">
                    {t.readyBody(
                      `${reading.temp.toFixed(1)} °C / pH ${reading.ph.toFixed(2)} / ${reading.tds} ppm / ${reading.moist}%`,
                      sel.name,
                    )}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </main>
  );
}

/* =============================================================== */
/*  Quick local score — same shape as the API's, minus the LLM     */
/* =============================================================== */

function bandScore(value: number, [lo, hi]: [number, number]): number {
  if (value >= lo && value <= hi) return 100;
  const span = Math.max(hi - lo, 1);
  const dist = value < lo ? lo - value : value - hi;
  return Math.max(0, Math.min(100, 100 * Math.exp(-dist / span)));
}

function quickScore(
  reading: { temp: number; ph: number; tds: number; moist: number },
  plant: Plant,
) {
  const parts = {
    temp: bandScore(reading.temp, plant.bands.temp),
    ph: bandScore(reading.ph, plant.bands.ph),
    tds: bandScore(reading.tds, plant.bands.tds),
    moist: bandScore(reading.moist, plant.bands.moist),
  };
  // Even-weighted summary — the API uses plant-specific weights.
  const score = Math.round((parts.temp + parts.ph + parts.tds + parts.moist) / 4);
  return { score, parts };
}
