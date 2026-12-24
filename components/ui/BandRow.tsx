"use client";

import { motion } from "motion/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

/** One reading on its own scale, with the crop's band marked: is the needle inside? */
export default function BandRow({
  label,
  ideal,
  unit,
  digits,
  value,
  band,
  locale,
  note,
}: {
  label: string;
  /** The word for "norm" in the current language. */
  ideal: string;
  unit: string;
  digits: number;
  value: number;
  band: [number, number];
  locale: string;
  note?: string;
}) {
  const ok = value >= band[0] && value <= band[1];
  // Visual range: pad 60% of the band width on each side.
  const span = band[1] - band[0] || 1;
  const min = band[0] - span * 0.6;
  const max = band[1] + span * 0.6;
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const left = ((band[0] - min) / (max - min)) * 100;
  const width = (span / (max - min)) * 100;
  const fmt = (n: number, d = 2) => n.toLocaleString(locale, { maximumFractionDigits: d });

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="flex items-center gap-2 text-lg font-bold">
          {ok ? (
            <CheckCircle2 aria-hidden className="h-5 w-5 text-leaf-600" strokeWidth={2.2} />
          ) : (
            <AlertCircle aria-hidden className="h-5 w-5 text-ember-500" strokeWidth={2.2} />
          )}
          {label}
        </span>
        <span className="font-mono text-2xl font-extrabold">
          {value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}
          {unit && <span className="ml-1 text-base font-medium text-ink-500">{unit}</span>}
        </span>
      </div>
      <div className="relative mt-2 h-2.5 rounded-full bg-paper-alt">
        <div className="absolute inset-y-0 rounded-full bg-leaf-300" style={{ left: `${left}%`, width: `${width}%` }} />
        <motion.div
          className="absolute -inset-y-1 left-0 w-full"
          initial={false}
          animate={{ x: `${pct}%` }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
        >
          <span className={`absolute inset-y-0 -left-0.5 w-1 rounded-full ${ok ? "bg-leaf-900" : "bg-ember-500"}`} />
        </motion.div>
      </div>
      <p className="mt-1.5 text-sm text-ink-500">
        {ideal} {fmt(band[0])}–{fmt(band[1])}
        {unit && ` ${unit}`}
        {note && ` · ${note}`}
      </p>
    </div>
  );
}
