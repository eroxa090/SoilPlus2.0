"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ArrowRight, Loader2, Radio, Sparkles } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useLang } from "@/components/LanguageProvider";
import PageHeader from "@/components/PageHeader";
import { CountUp, Reveal, Seeds, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { CROPS } from "@/lib/crops";
import { FORECAST } from "@/lib/i18n/pages/forecast";

type Forecast = {
  cropId: string;
  cropName: string;
  yieldPerHa: number;
  yieldTotalKg: number;
  fitness: number;
  confidence: number;
  outlook: "ok" | "marginal" | "risky";
  risks: string[];
  boosters: string[];
  notes?: string;
};

type AreaUnit = "m2" | "ha" | "sot";
const UNIT_TO_M2: Record<AreaUnit, number> = {
  m2: 1,
  sot: 100,
  ha: 10_000,
};

type T = (typeof FORECAST)["ru"];

export default function ForecastPage() {
  const { latest } = useSensor();
  const { lang } = useLang();
  const t = FORECAST[lang];
  const [cropId, setCropId] = useState("wheat");
  const [area, setArea] = useState(100);
  const [unit, setUnit] = useState<AreaUnit>("sot");
  const [region, setRegion] = useState(t.regionDefault);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Forecast | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const crop = useMemo(() => CROPS.find((c) => c.id === cropId), [cropId]);
  const areaM2 = area * UNIT_TO_M2[unit];

  async function submit() {
    if (busy || !crop || areaM2 <= 0) return;
    setBusy(true);
    setError(null);
    setWarning(null);
    setResult(null);
    try {
      const res = await fetch("/api/forecast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cropId: crop.id,
          areaM2,
          region: region.trim() || undefined,
          note: note.trim() || undefined,
          lang,
          reading: latest
            ? { temp: latest.temp, ph: latest.ph, tds: latest.tds, moist: latest.moist }
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? t.failed);
        return;
      }
      setResult(data.forecast as Forecast);
      setModel(data.model ?? null);
      if (data.warning) setWarning(data.warning);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap pb-20">
      <PageHeader place="forecast" title={t.title} lead={t.lead} />

      <div className="mt-10 grid gap-6 lg:grid-cols-5">
        {/* INPUT — field passport */}
        <Reveal className="lg:col-span-2">
          <div className="card p-6 sm:p-7">
            <h2 className="mb-5 text-[30px]">{t.fieldTitle}</h2>

            <Field label={t.crop}>
              <select value={cropId} onChange={(e) => setCropId(e.target.value)} className="input">
                {CROPS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "ru" ? `${c.nameRu} — ${c.name}` : `${c.name} — ${c.nameRu}`}
                  </option>
                ))}
              </select>
              {crop && <p className="mt-2 text-sm text-ink-500">{lang === "ru" ? crop.noteRu : crop.note}</p>}
            </Field>

            <div className="grid grid-cols-3 gap-2">
              <Field label={t.area} className="col-span-2">
                <input type="number" min={0} value={area} onChange={(e) => setArea(Number(e.target.value))} className="input font-mono" />
              </Field>
              <Field label={t.unit}>
                <select value={unit} onChange={(e) => setUnit(e.target.value as AreaUnit)} className="input">
                  {(["m2", "sot", "ha"] as AreaUnit[]).map((u) => (
                    <option key={u} value={u}>{t.units[u]}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label={t.region}>
              <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={80} className="input" />
            </Field>

            <Field label={t.note}>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder={t.notePh}
                className="input resize-none"
              />
            </Field>

            {/* Sensor status */}
            <div
              className={`mb-4 flex items-start gap-2 rounded-md p-4 text-sm ${
                latest ? "bg-leaf-50 text-leaf-800" : "bg-paper text-ink-700"
              }`}
            >
              <Radio className="mt-0.5 h-4 w-4 shrink-0" />
              {latest ? (
                <span>{t.liveReading(latest.moist, latest.ph.toFixed(2), latest.tds, latest.temp.toFixed(1))}</span>
              ) : (
                <span>
                  {t.noDevice[0]}
                  <Link href="/connect" className="font-medium underline underline-offset-2">{t.noDevice[1]}</Link>
                  {t.noDevice[2]}
                </span>
              )}
            </div>

            {error && (
              <div role="alert" className="mb-3 flex items-start gap-2 rounded-md border border-ember-500/40 bg-ember-50 p-3 text-sm text-ember-600">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button onClick={submit} disabled={busy || !crop || areaM2 <= 0} className="btn btn-ember w-full  disabled:opacity-50">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.counting}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" strokeWidth={2.5} />
                  {t.run}
                </>
              )}
            </button>
          </div>
        </Reveal>

        {/* OUTPUT */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                <ResultView forecast={result} model={model} warning={warning} areaM2={areaM2} t={t} locale={lang === "ru" ? "ru-RU" : "en-US"} />
              </motion.div>
            ) : busy ? (
              <motion.div
                key="busy"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full min-h-[320px] flex-col items-center justify-center card p-8 text-center"
              >
                <Seeds className="scale-150 text-leaf-600" />
                <p className="mt-6 text-2xl font-extrabold">{t.loading}</p>
                <p className="mt-1 text-ink-500">{t.loadingSub}</p>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full min-h-[320px] flex-col justify-center rounded-lg bg-ink-900 p-7 text-[#FBF4E6] sm:p-12"
              >
                <p className="text-[clamp(32px,3.2vw,50px)] font-extrabold leading-none">{t.emptyTitle}</p>
                <p className="mt-4 max-w-[30em] text-xl text-[#E6DAC5]">{t.emptyBody}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`mb-4 block ${className}`}>
      <span className="mb-1.5 block font-bold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

function ResultView({
  forecast,
  model,
  warning,
  areaM2,
  t,
  locale,
}: {
  forecast: Forecast;
  model: string | null;
  warning: string | null;
  areaM2: number;
  t: T;
  locale: string;
}) {
  const tonnes = forecast.yieldTotalKg / 1000;
  const tone =
    forecast.outlook === "ok" ? "chip-leaf"
    : forecast.outlook === "marginal" ? "chip-amber"
    : "bg-ember-500 text-white";

  return (
    <div className="space-y-5">
      <div className="card p-6 sm:p-9">
        <div className="flex flex-wrap items-center gap-3">
          <motion.span
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1], delay: 0.15 }}
            className={`chip ${tone}`}
          >
            {t.outlook[forecast.outlook]}
          </motion.span>
          {model && <span className="chip chip-ghost">{model}</span>}
        </div>

        <h2 className="mt-4 text-[46px] leading-none">{forecast.cropName}</h2>

        <dl className="mt-7 grid gap-x-6 sm:grid-cols-3">
          <Metric label={t.yield} value={forecast.yieldPerHa.toLocaleString(locale)} unit={t.kgHa} />
          <Metric
            label={t.onArea(areaM2.toLocaleString(locale))}
            value={tonnes >= 1 ? tonnes.toFixed(2) : forecast.yieldTotalKg.toLocaleString(locale)}
            unit={tonnes >= 1 ? t.tonnes : t.kg}
          />
          <Metric label={t.fitness} value={String(forecast.fitness)} unit="%" count />
        </dl>

        <div className="mt-5 flex items-center gap-3 text-ink-500">
          <span className="font-display">{t.confidence}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-alt">
            <motion.div
              className="h-full origin-left bg-leaf-600"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: forecast.confidence / 100 }}
              transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1], delay: 0.2 }}
            />
          </div>
          <span className="font-mono text-ink-900">{forecast.confidence}%</span>
        </div>

        {forecast.notes && <p className="mt-5 rounded-md bg-paper p-4 text-ink-700">{forecast.notes}</p>}
        {warning && (
          <p className="mt-3 flex items-start gap-2 rounded-md bg-amber-50 p-4 text-amber-600">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{warning}</span>
          </p>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <ListCard title={t.risks} items={forecast.risks} emptyHint={t.noRisks} tone="warn" />
        <ListCard title={t.boosters} items={forecast.boosters} emptyHint={t.noBoosters} tone="leaf" />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/irrigation" className="btn btn-primary group">
          {t.toIrrigation}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
        </Link>
        <Link href="/chat" className="btn btn-ghost">
          {t.toChat}
        </Link>
      </div>
    </div>
  );
}

function Metric({ label, value, unit, count = false }: { label: string; value: string; unit: string; count?: boolean }) {
  return (
    <div className="border-t border-ink-900/20 py-3">
      <dt className="font-bold text-ink-500">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1">
        <span className="text-[42px] font-extrabold leading-none tracking-[-0.02em]">
          {/* CountUp only for plain numbers — grouped ones like "4 200" would split */}
          {count ? <CountUp value={value} /> : value}
        </span>
        <span className="text-ink-500">{unit}</span>
      </dd>
    </div>
  );
}

function ListCard({ title, items, emptyHint, tone }: { title: string; items: string[]; emptyHint: string; tone: "warn" | "leaf" }) {
  return (
    <div className="card p-6">
      <h3 className="mb-3 text-2xl">{title}</h3>
      {items.length > 0 ? (
        <StaggerList className="space-y-2.5">
          {items.map((it, i) => (
            <StaggerItem key={i} className="flex gap-2.5 text-ink-700">
              <span className={tone === "warn" ? "text-amber-500" : "text-leaf-600"}>•</span>
              <span>{it}</span>
            </StaggerItem>
          ))}
        </StaggerList>
      ) : (
        <p className="text-sm text-ink-500">{emptyHint}</p>
      )}
    </div>
  );
}
