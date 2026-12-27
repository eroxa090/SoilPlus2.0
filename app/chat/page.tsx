"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowUp, Loader2, Radio, WifiOff } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useLang } from "@/components/LanguageProvider";
import PageHeader from "@/components/PageHeader";
import { Reveal, Seeds } from "@/components/motion/Motion";
import { CROPS } from "@/lib/crops";
import { CHAT } from "@/lib/i18n/pages/chat";

type Msg = { role: "user" | "assistant"; content: string; ts: number };

export default function ChatPage() {
  const { latest, status, ip } = useSensor();
  const { lang } = useLang();
  const t = CHAT[lang];
  const [cropId, setCropId] = useState<string>("");
  const [areaM2, setAreaM2] = useState<number>(0);
  // The greeting is rendered from the dictionary so it follows the language
  // switch. It is UI-only: Gemini rejects a history that opens with a model turn.
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Persist crop + area choice so /chat and /irrigation share the same context.
  useEffect(() => {
    try {
      const raw = localStorage.getItem("soilplus.irrigation");
      if (raw) {
        const v = JSON.parse(raw) as { cropId?: string; area?: number; unit?: "m2" | "ha" | "sot" };
        if (v.cropId) setCropId(v.cropId);
        if (typeof v.area === "number" && v.unit) {
          const k = v.unit === "ha" ? 10000 : v.unit === "sot" ? 100 : 1;
          setAreaM2(v.area * k);
        }
      }
    } catch {/* ignore */}
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const crop = useMemo(() => CROPS.find((c) => c.id === cropId), [cropId]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;

    const userMsg: Msg = { role: "user", content: clean, ts: Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);
    setDraft("");
    setBusy(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.map((m) => ({ role: m.role, content: m.content })),
          reading: latest
            ? { temp: latest.temp, ph: latest.ph, tds: latest.tds, moist: latest.moist, tdsUnsure: latest.tdsUnsure }
            : null,
          cropId: cropId || undefined,
          areaM2: areaM2 > 0 ? areaM2 : undefined,
        }),
      });
      const json = await res.json();
      const reply: string = json.reply ?? t.emptyReply;
      setMessages((m) => [...m, { role: "assistant", content: reply, ts: Date.now() }]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: e instanceof Error ? `${t.errorPrefix}: ${e.message}` : t.failed,
          ts: Date.now(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(draft);
    }
  };

  const live = status === "connected";

  return (
    <main className="wrap pb-20">
      <PageHeader
        place="chat"
        title={t.title}
        lead={t.lead}
        aside={
          <div className="flex items-center gap-2">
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
                  <WifiOff className="h-3 w-3" />
                  {t.demo}
                </>
              )}
            </span>
            {ip && <span className="text-sm text-[#E6DAC5]">{ip}</span>}
          </div>
        }
      />

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        {/* Conversation */}
        <Reveal className="flex flex-col overflow-hidden rounded-md bg-white shadow-card">
          {/* What the agronomist already knows */}
          <p className="flex flex-wrap items-center gap-x-2 border-b border-ink-900/10 px-6 py-4 text-sm text-ink-500 sm:px-8">
            <b className="text-ink-900">{t.context}:</b>
            {[
              latest
                ? `${latest.temp.toFixed(1)} °C, pH ${latest.ph.toFixed(2)}, ${latest.tds} ppm, ${latest.moist}%`
                : t.noDevice,
              crop && (lang === "ru" ? crop.nameRu : crop.name),
              areaM2 > 0 && (areaM2 >= 10000 ? `${(areaM2 / 10000).toFixed(2)} ${t.ha}` : `${areaM2.toFixed(0)} ${t.m2}`),
            ].filter(Boolean).join(" · ")}
          </p>

          {/* Messages */}
          <div
            ref={scrollerRef}
            className="min-h-[440px] flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-5 py-7 sm:px-8"
          >
            <Bubble role="assistant" content={t.greeting} name={t.agronomist} />
            {messages.map((m) => (
              <Bubble key={m.ts} role={m.role} content={m.content} name={m.role === "user" ? t.you : t.agronomist} />
            ))}
            <AnimatePresence>
              {busy && (
                <motion.div
                  key="thinking"
                  role="status"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  className="flex items-center gap-3 font-bold text-ink-500"
                >
                  <Seeds className="text-leaf-600" />
                  {t.thinking}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Suggestions — fold away once the conversation starts */}
          <AnimatePresence initial={false}>
          {messages.length === 0 && (
            <motion.div
              key="suggestions"
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", bounce: 0, visualDuration: 0.3 }}
              style={{ overflow: "hidden" }}
              className="px-6 pb-5 pt-1 sm:px-8"
            >
              <p className="mb-3 font-bold text-ink-500">{t.try}</p>
              <div className="flex flex-wrap gap-2">
                {t.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="min-h-[44px] rounded-md bg-paper px-4 py-2 text-left font-bold text-ink-700 transition-colors hover:bg-paper-alt hover:text-ink-900"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Composer */}
          <form onSubmit={onSubmit} className="flex items-end gap-3 border-t border-ink-900/10 px-5 py-4 sm:px-8">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              rows={2}
              placeholder={t.placeholder}
              className="input flex-1 resize-none leading-snug"
            />
            <button
              type="submit"
              disabled={busy || draft.trim().length === 0}
              className="btn btn-ember h-[52px] w-[52px] shrink-0 p-0"
              aria-label={t.send}
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" strokeWidth={2.5} />}
            </button>
          </form>
        </Reveal>

        {/* Side context panel */}
        <aside className="flex flex-col gap-6">
          <Reveal delay={0.08} className="rounded-lg bg-ink-900 p-6 text-[#FBF4E6]">
            <p className="text-2xl font-extrabold">{t.liveReading}</p>
            {latest ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-5">
                {[
                  { label: t.readings.temp,  v: `${latest.temp.toFixed(1)}°C` },
                  { label: t.readings.ph,    v: latest.ph.toFixed(2) },
                  { label: t.readings.tds,   v: `${latest.tds} ppm` },
                  { label: t.readings.moist, v: `${latest.moist}%` },
                ].map((m) => (
                  <div key={m.label} className="border-t border-[#FBF4E6]/20 py-3">
                    <dt className="text-sm text-[#E6DAC5]">{m.label}</dt>
                    <dd className="font-mono text-[26px] font-extrabold">{m.v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="mt-2">
                <p className="text-[#E6DAC5]">{t.connectHint}</p>
                <Link href="/connect" className="btn btn-felt mt-5 w-full">
                  <Radio className="h-4 w-4" />
                  {t.connect}
                </Link>
              </div>
            )}
          </Reveal>

          <Reveal delay={0.14} className="card p-6">
            <label htmlFor="crop" className="text-2xl font-extrabold">{t.cropContext}</label>
            <p className="mt-2 text-ink-500">{t.cropHint}</p>
            <select
              id="crop"
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              className="input mt-3"
            >
              <option value="">{t.noCrop}</option>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === "ru" ? `${c.nameRu} · ${c.name}` : `${c.name} · ${c.nameRu}`}
                </option>
              ))}
            </select>
            {crop && (
              <motion.dl
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 divide-y divide-ink-900/10"
              >
                {[
                  [t.crop.ph, `${crop.phMin}–${crop.phMax}`],
                  [t.crop.moist, `${crop.wOptMin}–${crop.wOptMax}%`],
                  [t.crop.ec, `${crop.ecMax} ppm`],
                  [t.crop.root, `${crop.rootDepth} ${t.crop.m}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1.5">
                    <dt className="text-ink-500">{k}</dt>
                    <dd className="font-mono font-bold">{v}</dd>
                  </div>
                ))}
              </motion.dl>
            )}
          </Reveal>

          <Reveal delay={0.2} className="px-1">
            <p className="text-2xl font-extrabold">{t.calcTitle}</p>
            <p className="mt-2 text-ink-700">{t.calcBody}</p>
            <Link href="/irrigation" className="btn btn-ghost group mt-4 w-full">
              {t.calcCta}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
            </Link>
          </Reveal>
        </aside>
      </div>
    </main>
  );
}

/* ================================================================ */

function Bubble({ role, content, name }: { role: "user" | "assistant"; content: string; name: string }) {
  const isUser = role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
      className={`max-w-[44em] ${isUser ? "ml-auto w-fit max-w-[82%]" : ""}`}
    >
      <p className={`mb-1 text-sm font-bold text-ink-500 ${isUser ? "text-right" : ""}`}>{name}</p>
      <div className={`whitespace-pre-wrap rounded-lg text-lg ${isUser ? "bg-ink-900 px-5 py-3 text-[#FBF4E6]" : ""}`}>{content}</div>
    </motion.div>
  );
}
