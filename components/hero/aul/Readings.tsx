"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import { useLang } from "@/components/LanguageProvider";
import { AnimatedNumber } from "@/components/motion/Motion";
import type { SoilReading } from "@/hooks/useSoilSocket";
import { useReading } from "./useReading";
import s from "./aul.module.css";

const ROWS: { key: keyof SoilReading; unit: string; digits: number }[] = [
  { key: "moist", unit: "%", digits: 0 },
  { key: "ph", unit: "pH", digits: 2 },
  { key: "tds", unit: "ppm", digits: 0 },
  { key: "temp", unit: "°C", digits: 1 },
];

/** The four readings. In the live scene each one is tied to the probe by a thread. */
export default function Readings({ progress, still }: { progress: MotionValue<number>; still: boolean }) {
  const { t, lang } = useLang();
  const { live, reading } = useReading();
  const c = t.home.aul;
  return (
    <div className={s.readings}>
      <h2>{c.readingsTitle}</h2>
      <p className={s.source} data-live={live ? "" : undefined}>{live ? c.live : c.sample}</p>
      <dl>
        {ROWS.map((r, i) => (
          <Row key={r.key} i={i} progress={progress} still={still}>
            <dt>{c.labels[r.key]}</dt>
            <dd>
              <AnimatedNumber value={reading[r.key]} locale={lang === "ru" ? "ru-RU" : "en-US"} decimals={r.digits} />
              <span>{r.unit}</span>
            </dd>
          </Row>
        ))}
      </dl>
      {!live && <p className={s.verdict}>{c.verdict}</p>}
    </div>
  );
}

function Row({ i, progress, still, children }: { i: number; progress: MotionValue<number>; still: boolean; children: React.ReactNode }) {
  const from = 0.6 + i * 0.035;
  const opacity = useTransform(progress, [from, from + 0.09], [0, 1]);
  const x = useTransform(progress, [from, from + 0.12], [36, 0]);
  return <motion.div data-row="" style={still ? { opacity: 1, x: 0 } : { opacity, x }}>{children}</motion.div>;
}
