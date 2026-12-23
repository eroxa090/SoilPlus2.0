"use client";

import { useState, type CSSProperties } from "react";
import { motion, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { useLang } from "@/components/LanguageProvider";
import { AnimatedNumber } from "@/components/motion/Motion";
import type { SoilReading } from "@/hooks/useSoilSocket";
import { LIT_AT, SENSORS, SINK, deed, groundState, isLow, isNarrow } from "./scene/path";
import s from "./aul.module.css";

type Key = keyof typeof SENSORS;
export type Size = { w: number; h: number };

/** In the order the ground gives them up. */
const READINGS: { key: Key; unit: string; digits: number }[] = [
  { key: "tds", unit: "ppm", digits: 0 },
  { key: "ph", unit: "", digits: 2 },
  { key: "temp", unit: "°C", digits: 1 },
  { key: "moist", unit: "%", digits: 0 },
];

/** From a figure's underline to its sensor, in pixels of the stage. */
function leaders({ w, h }: Size) {
  const g = groundState(w, h);
  const at = (k: Key, dx: number) => ({ x: g.cx * w + (SENSORS[k].x + dx) * g.ppu, y: g.gy * h - SENSORS[k].y * g.ppu });
  const pad = Math.max(Math.min(72, Math.max(20, w * 0.042)), (w - 1560) / 2);
  const col = Math.min(270, g.cx * w - 0.98 * g.ppu - pad); // beside the ruler on the left, beside the electrode on the right
  const upper = g.gy * h + 0.35 * g.ppu;
  const lower = g.gy * h + 0.78 * g.ppu;
  const left = (k: Key, y: number, dx: number) => { const a = at(k, dx); return { a, y, side: "left" as const, x: pad, col, d: `M${pad} ${y}H${a.x - Math.abs(y - a.y) * 0.8}L${a.x} ${a.y}` }; };
  const right = (k: Key, y: number, dx: number) => { const a = at(k, dx); return { a, y, side: "right" as const, x: w - pad, col, d: `M${w - pad} ${y}H${a.x + Math.abs(y - a.y) * 0.45}L${a.x} ${a.y}` }; };
  return { temp: left("temp", upper, -0.07), moist: left("moist", lower, -0.2), ph: right("ph", upper, 0.1), tds: right("tds", lower, 0.02) };
}

/** The underground: heading, true-size ruler and four figures, placed on the scene to the pixel. */
export function LiveGround({ p, size, reading, fromBoard }: { p: MotionValue<number>; size: Size; reading: SoilReading; fromBoard: boolean }) {
  const { lang } = useLang();
  const { w, h } = size;
  const count = (v: number) => LIT_AT.filter((a) => v >= a).length;
  const [lit, setLit] = useState(() => count(p.get()));
  useMotionValueEvent(p, "change", (v) => setLit(count(v)));
  const opacity = useTransform(p, [0.42, 0.5], [0, 1]);
  const low = isNarrow(w, h);
  const words = useTransform(p, [0.42, 0.5, 0.88, 0.95], low ? [0, 1, 1, 1] : [0, 1, 1, 0]); // gone before they reach the header
  const rise = useTransform(p, [0.42, 0.52], [28, 0]);
  const shade = useTransform(p, [0.4, 0.54], [0, 1]);
  const follow = useTransform(p, (v) => -deed(v, 0).sink * SINK * h);
  const visibility = useTransform(p, (v): "visible" | "hidden" => (v > 0.415 ? "visible" : "hidden"));
  const wide = !isNarrow(w, h) && !isLow(w, h);
  const lines = wide ? leaders(size) : null;
  const g = groundState(w, h);

  return (
    <>
      <motion.div className={s.shade} style={{ opacity: shade }} aria-hidden />
      <motion.div className={s.earth} style={{ y: follow, visibility }}>
        <motion.div className={s.answerSeat} style={{ opacity: words, y: rise }}><Answer fromBoard={fromBoard} /></motion.div>
        {wide && <Ruler top={g.gy * h} left={g.cx * w - 0.7 * g.ppu} cm={g.ppu / 10} opacity={opacity} />}
        {lines && (
          <svg className={s.leaders} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
            {READINGS.map((r, i) => (
              <g key={r.key} data-lit={i < lit ? "" : undefined}>
                <path d={lines[r.key].d} pathLength={1} />
                <circle cx={lines[r.key].a.x} cy={lines[r.key].a.y} r={4} />
              </g>
            ))}
          </svg>
        )}
        <dl className={wide ? undefined : s.list}>
          {READINGS.map((r, i) => {
            const l = lines?.[r.key];
            const at: CSSProperties | undefined = l ? { position: "absolute", bottom: h - l.y + 6, width: l.col, ...(l.side === "left" ? { left: l.x } : { right: w - l.x }) } : undefined;
            return (
              <div key={r.key} className={s.reading} style={at} data-lit={i < lit ? "" : undefined}>
                <Figure def={r} value={i < lit ? reading[r.key] : 0} locale={lang === "ru" ? "ru-RU" : "en-US"} />
              </div>
            );
          })}
        </dl>
      </motion.div>
    </>
  );
}

/** The same words beside a still of the finished cut. */
export function StillGround({ reading, fromBoard }: { reading: SoilReading; fromBoard: boolean }) {
  const { lang } = useLang();
  return (
    <div className={s.stillWords}>
      <Answer fromBoard={fromBoard} />
      <dl className={s.stillList}>
        {READINGS.map((r) => <div key={r.key} className={s.reading} data-lit=""><Figure def={r} value={reading[r.key]} locale={lang === "ru" ? "ru-RU" : "en-US"} /></div>)}
      </dl>
    </div>
  );
}

function Answer({ fromBoard }: { fromBoard: boolean }) {
  const { t } = useLang();
  const c = t.home.aul;
  return (
    <div className={s.answer}>
      <h2>{c.answer}</h2>
      <p data-live={fromBoard ? "" : undefined}><strong>{fromBoard ? c.live : c.sample}</strong> {fromBoard ? c.liveNote : c.sampleNote}</p>
    </div>
  );
}

function Figure({ def, value, locale }: { def: (typeof READINGS)[number]; value: number; locale: string }) {
  const { t } = useLang();
  const c = t.home.aul.readings[def.key];
  return (
    <>
      <dt>{c.name} <span>{c.where}</span></dt>
      <dd>
        <AnimatedNumber value={value} locale={locale} decimals={def.digits} />
        {def.unit && <span className={s.unit}>{def.unit}</span>}
      </dd>
    </>
  );
}

/** Depth scale at true size: the same pixels per centimetre as the scene. */
function Ruler({ top, left, cm, opacity }: { top: number; left: number; cm: number; opacity: MotionValue<number> }) {
  const { t } = useLang();
  return (
    <motion.div className={s.ruler} style={{ opacity, top, left }} aria-hidden>
      {Array.from({ length: 11 }, (_, i) => (
        <span key={i} data-major={i % 5 === 0 ? "" : undefined} style={{ transform: `translateY(${i * cm}px)` }}>
          {i > 0 && i % 5 === 0 && <b>{i} {t.home.aul.cm}</b>}
        </span>
      ))}
    </motion.div>
  );
}
