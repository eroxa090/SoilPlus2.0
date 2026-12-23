"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowRight, Check, Copy, Radio, Wifi } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useLang } from "@/components/LanguageProvider";
import PageHeader from "@/components/PageHeader";
import { AnimatedNumber, DrawnCheck, Reveal, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { CONNECT } from "@/lib/i18n/pages/connect";

// Main hotspot: SOILPLUS_WIFI_SSID in firmware/soilplus/secrets.h (gitignored).
// The board also knows up to two more (_2, _3) and joins whichever is nearby.
const HOTSPOT_SSID = "iPhoneyers";

export default function ConnectPage() {
  const { ip, setIp, status, connect, close, error, latest } = useSensor();
  const { lang } = useLang();
  const t = CONNECT[lang];
  const [draft, setDraft] = useState(ip);
  const [copied, setCopied] = useState(false);
  const [https, setHttps] = useState(false);

  useEffect(() => setDraft(ip), [ip]);
  useEffect(() => setHttps(window.location.protocol === "https:"), []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    setIp(clean);
    connect(clean);
  };

  const copySSID = async () => {
    try {
      await navigator.clipboard.writeText(HOTSPOT_SSID);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {/* ignore */}
  };

  const currentStep =
    status === "connected" ? 4
    : ip ? 3
    : 2;

  return (
    <main className="wrap pb-20">
      <PageHeader
        place="connect"
        title={t.title}
        lead={t.lead}
        aside={<StatusBadge status={status} ip={ip} label={t.status[status]} />}
      />

      {https && (
        <Reveal className="mt-8 flex gap-4 rounded-lg bg-ember-50 p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-ember-500" />
          <div>
            <p className="text-xl font-extrabold text-ember-600">{t.httpsTitle}</p>
            <p className="mt-1 text-ink-700">
              {t.httpsBody}{" "}
              <code className="rounded bg-paper-alt px-1.5 py-0.5 font-code text-[0.88em] text-ink-900">http://localhost:3000/connect</code>
            </p>
          </div>
        </Reveal>
      )}

      {/* Progress — four stamped steps sewn together */}
      <div className="relative mt-12">
        <StaggerList ordered className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {t.steps.map((s, i) => {
            const n = i + 1;
            const done = currentStep > n;
            const active = currentStep === n;
            return (
              <StaggerItem key={s.title}>
                {/* the line fills as the step is reached */}
                <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-ink-900/15">
                  <span className={`block h-full origin-left transition-transform duration-500 ${done ? "bg-leaf-500" : "bg-ember-500"} ${done || active ? "" : "scale-x-0"}`} />
                </span>
                <span className="mt-4 flex h-9 items-center text-[34px] font-extrabold leading-none">
                  {done ? <DrawnCheck className="h-8 w-8 text-leaf-600" /> : <span className={active ? "text-ember-500" : "text-ink-300"}>{n}</span>}
                </span>
                <p className="mt-2 text-xl font-extrabold">{s.title}</p>
                <p className="mt-1 text-ink-500">{s.sub}</p>
              </StaggerItem>
            );
          })}
        </StaggerList>
      </div>

      {/* Main grid */}
      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Form + help + pinout */}
        <Reveal className="card p-6 sm:p-9">
          <form onSubmit={onSubmit}>
            <label htmlFor="ip" className="text-[28px] font-extrabold">{t.ipLabel}</label>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                id="ip"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="172.20.10.2"
                inputMode="decimal"
                autoComplete="off"
                className="input min-h-[56px] font-mono text-[22px] font-bold"
              />
              <button type="submit" className="btn btn-primary">
                <Radio className="h-4 w-4" strokeWidth={2.5} />
                {t.connect}
              </button>
              {ip && status !== "closed" && (
                <button type="button" onClick={close} className="btn btn-ghost">
                  {t.disconnect}
                </button>
              )}
            </div>
            {error && (
              <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-ember-600">
                <AlertCircle className="h-4 w-4" /> {error}
              </p>
            )}
          </form>

          <div className="my-8 border-t border-ink-900/15" />

          <div className="grid gap-7 sm:grid-cols-2">
            <div>
              <h2 className="text-2xl">{t.hotspotTitle}</h2>
              <p className="mt-2 text-ink-700">
                {t.hotspotBody}{" "}
                <code className="rounded bg-paper-alt px-1.5 py-0.5 font-code text-[0.88em] text-ink-900">{HOTSPOT_SSID}</code>.{" "}
                {t.hotspotPass}
              </p>
              <p className="mt-2 font-bold">{t.hotspotLaptop}</p>
              <button onClick={copySSID} className="btn btn-ghost mt-4">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t.copied : t.copy}
              </button>
            </div>
            <div>
              <h2 className="text-2xl">{t.ipTitle}</h2>
              <p className="mt-2 text-ink-700">
                {t.ipBody}{" "}
                <code className="rounded bg-paper-alt px-1.5 py-0.5 font-code text-[0.88em] text-ink-900">115200</code>.{" "}
                {t.ipBody2}
              </p>
            </div>
          </div>

          <div className="my-8 border-t border-ink-900/15" />

          {/* Pinout, printed like a wiring label */}
          <h2 id="firmware" className="scroll-mt-28 text-2xl">{t.pinoutTitle}</h2>
          <table className="mt-4 w-full border-collapse text-left">
            <tbody>
              {t.pins.map(([l, p]) => (
                <tr key={p} className="border-b border-ink-900/10 last:border-ink-900/60">
                  <td className="py-2.5 pr-4 text-ink-700">{l}</td>
                  <td className="whitespace-nowrap py-2.5 text-right font-bold">{p}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 flex gap-2 rounded-md bg-amber-50 p-4 text-ink-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            {t.pinoutNote}
          </p>
        </Reveal>

        {/* Live preview — dark instrument panel */}
        <Reveal delay={0.1} className="flex flex-col overflow-hidden rounded-lg bg-ink-900 lg:sticky lg:top-24 lg:self-start text-[#FBF4E6]">
          <div className="flex items-center justify-between border-b border-[#FBF4E6]/20 px-6 py-4 sm:px-8">
            <span className="text-2xl font-extrabold">{t.preview}</span>
            <StatusBadge status={status} ip={ip} label={t.status[status]} compact />
          </div>
          <div className="flex-1 px-6 py-5 sm:px-8">
            {latest ? (
              <dl className="grid grid-cols-2 gap-x-6">
                {[
                  { label: t.readings.temp,  v: latest.temp,  d: 1, u: "°C" },
                  { label: t.readings.ph,    v: latest.ph,    d: 2, u: "" },
                  { label: t.readings.tds,   v: latest.tds,   d: 0, u: "ppm" },
                  { label: t.readings.moist, v: latest.moist, d: 0, u: "%" },
                ].map((m) => (
                  <div key={m.label} className="border-b border-[#FBF4E6]/20 py-5">
                    <dt className="text-[#E6DAC5]">{m.label}</dt>
                    <dd className="mt-1 font-mono">
                      <AnimatedNumber value={m.v} locale="en-US" decimals={m.d} grouping={false} className="text-[52px] font-extrabold leading-none" />
                      {m.u && <span className="ml-1.5 text-lg text-[#E6DAC5]">{m.u}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-14 text-center">
                <Wifi aria-hidden className="h-10 w-10 animate-breath" strokeWidth={1.8} />
                <p className="mt-5 text-[28px] font-extrabold">{t.waiting}</p>
                <p className="mt-2 max-w-xs text-[#E6DAC5]">{t.waitingSub}</p>
              </div>
            )}
          </div>
          {latest && (
            <div className="border-t border-[#FBF4E6]/20 px-6 py-4 sm:px-8">
              <Link href="/dashboard" className="btn btn-ember group w-full">
                {t.openDashboard}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
              </Link>
            </div>
          )}
        </Reveal>
      </div>

      {/* Calibration — serial commands */}
      <Reveal className="mt-20">
        <section id="calibration" className="scroll-mt-28">
          <h2 className="text-[clamp(32px,3.4vw,52px)]">{t.calTitle}</h2>
          <p className="mt-3 max-w-[42em] text-xl text-ink-700">{t.calLead}</p>
          <dl className="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {t.cal.map(([cmd, what]) => (
              <div key={cmd} className="flex items-baseline gap-3 border-b border-ink-900/15 py-3">
                <dt>
                  <code className="whitespace-nowrap rounded bg-ink-900 px-2 py-0.5 font-code text-[0.88em] text-[#EFE2C8]">{cmd}</code>
                </dt>
                <dd className="text-ink-700">{what}</dd>
              </div>
            ))}
          </dl>
        </section>
      </Reveal>
    </main>
  );
}

/* ================================================================ */
function StatusBadge({
  status,
  ip,
  label,
  compact = false,
}: {
  status: ReturnType<typeof useSensor>["status"];
  ip: string;
  label: string;
  compact?: boolean;
}) {
  const COLOR = {
    idle:         "chip-ghost",
    connecting:   "chip-aqua",
    connected:    "chip-leaf",
    reconnecting: "chip-amber",
    error:        "chip-amber",
    closed:       "chip-ghost",
  } as const;
  return (
    <div className="flex items-center gap-2">
      <span className={`chip ${COLOR[status]}`}>
        {status === "connected" && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-leaf-500/70" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-leaf-500" />
          </span>
        )}
        {label}
      </span>
      {!compact && ip && <span className="text-sm text-[#E6DAC5]">{ip}</span>}
    </div>
  );
}
