"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";

/**
 * Small motion kit for the whole site. Every piece honours the OS
 * "reduce motion" setting, through <MotionProvider> or useReducedMotion.
 */

const EASE = [0.2, 0.8, 0.2, 1] as const;

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Fades and slides its children in the first time they scroll into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
  x = 0,
  rotate = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  x?: number;
  rotate?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, x, rotate }}
      whileInView={{ opacity: 1, y: 0, x: 0, rotate: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const groupVariants: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

/** A list whose items cascade in one after another. */
export function StaggerList({
  children,
  className,
  ordered = false,
}: {
  children: React.ReactNode;
  className?: string;
  ordered?: boolean;
}) {
  const List = ordered ? motion.ol : motion.ul;
  return (
    <List
      className={className}
      variants={groupVariants}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "-60px" }}
    >
      {children}
    </List>
  );
}

export function StaggerItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.li className={className} variants={itemVariants}>
      {children}
    </motion.li>
  );
}

/** Background layer that drifts slower than the page (parallax). */
export function Parallax({
  children,
  className,
  distance = 140,
}: {
  children: React.ReactNode;
  className?: string;
  distance?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, distance]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.08, 1.18]);
  return (
    <div ref={ref} className={`absolute inset-0 -z-10 overflow-hidden ${className ?? ""}`}>
      <motion.div className="absolute inset-0" style={{ y, scale }}>
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Counts the number inside a stat like "−35%" or "+5,4%" up from zero
 * when it scrolls into view, keeping its sign, suffix and decimal mark.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const m = value.match(/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/);
  const [shown, setShown] = useState(value);

  // Reset to zero as soon as we hydrate so the count starts from nothing.
  useEffect(() => {
    if (!m || reduce || inView) return;
    setShown(m[1] + m[2].replace(/\d/g, "0") + m[3]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!m || !inView || reduce) return;
    const [, pre, num, post] = m;
    const sep = num.includes(",") ? "," : ".";
    const decimals = num.split(/[.,]/)[1]?.length ?? 0;
    const target = parseFloat(num.replace(",", "."));
    const controls = animate(0, target, {
      duration: 1.4,
      ease: EASE,
      onUpdate: (v) => setShown(pre + v.toFixed(decimals).replace(".", sep) + post),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce, value]);

  return (
    <span ref={ref} className={className}>
      {shown}
    </span>
  );
}

/**
 * A number that rolls to its new value instead of jumping, with the
 * locale's grouping ("231 840") and a fixed number of decimals.
 */
export function AnimatedNumber(props: {
  value: number;
  locale: string;
  decimals?: number;
  grouping?: boolean;
  className?: string;
}) {
  // Remount on a format change so the old format never animates into the new.
  return <RollingNumber key={`${props.locale}-${props.decimals}-${props.grouping}`} {...props} />;
}

function RollingNumber({
  value,
  locale,
  decimals = 0,
  grouping = true,
  className,
}: {
  value: number;
  locale: string;
  decimals?: number;
  grouping?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useSpring(value, { stiffness: 90, damping: 20, mass: 0.8 });
  const nf = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping: grouping,
      }),
    [locale, decimals, grouping],
  );
  const text = useTransform(() => nf.format(mv.get()));

  useEffect(() => {
    if (reduce) mv.jump(value);
    else mv.set(value);
  }, [mv, value, reduce]);

  return (
    <motion.span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {text}
    </motion.span>
  );
}

/** A tick that draws itself, for a step that has just been completed. */
export function DrawnCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, ease: EASE, delay: 0.1 }}
      />
    </svg>
  );
}

/** Three hopping seeds: the site-wide "working on it" indicator. */
export function Seeds({ className }: { className?: string }) {
  return (
    <span aria-hidden className={`seeds ${className ?? ""}`}>
      <i />
      <i />
      <i />
    </span>
  );
}
