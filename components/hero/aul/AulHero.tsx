"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import AulHeader from "./AulHeader";
import Readings from "./Readings";
import { alegreya } from "./font";
import type { AulStage } from "./scene/stage";
import s from "./aul.module.css";

/** wait: poster, 3D on its way. live: the scene runs. still: no WebGL or reduced motion, two composed stills. */
type Mode = "wait" | "live" | "still";

const IMG = "/hero-aul/still-";
/** Coming back to the page inside one visit skips the walk out of the yurt. */
let seen = false;

export default function AulHero() {
  const { t } = useLang();
  const c = t.home.aul;
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const threads = useRef<SVGSVGElement>(null);
  const stage = useRef<AulStage | null>(null);
  const [mode, setMode] = useState<Mode>("wait");
  const [arrived, setArrived] = useState(false);
  const reduce = useReducedMotion();
  // The server cannot know the setting, so it applies after mount; CSS already shows the stills in the first frame.
  const [calm, setCalm] = useState(false);
  useEffect(() => setCalm(!!reduce), [reduce]);
  const still = mode === "still" || calm;

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    stage.current?.scroll(p);
    if (p > 0.01) stage.current?.hurry();
  });
  const copyOpacity = useTransform(scrollYProgress, [0.06, 0.3], [1, 0]);
  const copyY = useTransform(scrollYProgress, [0, 0.34], [0, -90]);
  const copyShown = useTransform(scrollYProgress, (p): "visible" | "hidden" => (p > 0.31 ? "hidden" : "visible"));
  const bedOpacity = useTransform(scrollYProgress, [0.52, 0.68], [0, 1]);
  const soil = useTransform(scrollYProgress, [0.86, 1], [0, 1]);
  const drawn = useTransform(scrollYProgress, [0.66, 0.84], [0, 1]);

  useEffect(() => {
    if (reduce) return;
    const box = host.current;
    const root = section.current;
    if (!box || !root) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    if (!probe || connection?.saveData || typeof DecompressionStream === "undefined") {
      setMode("still");
      return;
    }
    const ac = new AbortController();
    const canvas = document.createElement("canvas");
    box.append(canvas);
    let visible = true;
    let live: AulStage | null = null;
    const sync = () => live?.run(visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    const ro = new ResizeObserver(() => live?.resize(box.clientWidth, box.clientHeight));
    const point = (e: PointerEvent) => live?.pointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    const skip = () => live?.hurry();
    const rows = Array.from(root.querySelectorAll<HTMLElement>("[data-row]"));
    /** Ties each reading to the spot where the probe enters the soil. */
    const tie = (x: number, y: number) => {
      const svg = threads.current;
      if (!svg || scrollYProgress.get() < 0.6) return;
      const frame = box.getBoundingClientRect();
      const paths = svg.children;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i].getBoundingClientRect();
        const ax = r.right - frame.left + 10;
        const ay = r.top - frame.top + r.height * 0.56;
        paths[i].setAttribute("d", `M${ax.toFixed(1)} ${ay.toFixed(1)}C${(ax + (x - ax) * 0.55).toFixed(1)} ${ay.toFixed(1)} ${(x - (x - ax) * 0.3).toFixed(1)} ${(y + 6 - i * 4).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    };

    const boot = async () => {
      const { createStage } = await import("./scene/stage");
      if (ac.signal.aborted) return;
      const made = await createStage(canvas, {
        width: box.clientWidth,
        height: box.clientHeight,
        phone: window.innerWidth < 800 || window.matchMedia("(pointer: coarse)").matches,
        intro: !seen,
        signal: ac.signal,
        onArrive: () => { seen = true; setArrived(true); },
        onProbe: tie,
        onLost: () => setMode("still"),
      });
      if (ac.signal.aborted) return made.dispose();
      live = stage.current = made;
      made.scroll(scrollYProgress.get());
      if (scrollYProgress.get() > 0.01) made.hurry();
      if (process.env.NODE_ENV !== "production") (window as Window & { __aul?: AulStage }).__aul = made;
      setMode("live");
      sync();
    };
    // the headline and the poster paint first
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => start(), { timeout: 600 }) : window.setTimeout(() => start(), 120);
    const start = () => boot().catch((e: unknown) => {
      if (ac.signal.aborted) return;
      console.warn("Aul scene unavailable, showing the still.", e);
      setMode("still");
    });

    io.observe(root);
    ro.observe(box);
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("keydown", skip);
    document.addEventListener("visibilitychange", sync);
    return () => {
      ac.abort();
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number); else clearTimeout(idle as number);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", point);
      window.removeEventListener("keydown", skip);
      document.removeEventListener("visibilitychange", sync);
      live?.dispose();
      stage.current = null;
      canvas.remove();
    };
  }, [reduce, scrollYProgress]);

  const poster = (name: string, className: string, lazy = false) => (
    <picture className={className}>
      {name === "open" && <source media="(prefers-reduced-motion: reduce) and (max-aspect-ratio: 17/20)" srcSet={`${IMG}aul-tall.webp`} />}
      {name === "open" && <source media="(prefers-reduced-motion: reduce)" srcSet={`${IMG}aul.webp`} />}
      <source media="(max-aspect-ratio: 17/20)" srcSet={`${IMG}${name}-tall.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${IMG}${name}.webp`} alt="" decoding="async" loading={lazy ? "lazy" : "eager"} fetchPriority={lazy ? "auto" : "high"} />
    </picture>
  );

  return (
    <section ref={section} className={`${s.hero} ${alegreya.variable}`} data-mode={still ? "still" : mode} data-arrived={arrived || still ? "" : undefined}>
      <AulHeader />
      <div className={s.pin}>
        <div className={s.view}>
          {poster(mode === "still" ? "aul" : "open", s.poster)}
          <div ref={host} className={s.canvas} aria-hidden />
          <motion.div className={s.scrim} aria-hidden style={still ? { opacity: 1 } : { opacity: copyOpacity }} />
          <p className="sr-only">{c.scene}</p>
          <motion.div className={s.copy} style={still ? { opacity: 1, y: 0, visibility: "visible" } : { opacity: copyOpacity, y: copyY, visibility: copyShown }}>
            <h1>
              {c.title.map((line) => <span key={line}>{line} </span>)}
            </h1>
            <p className={s.lead}>{c.lead}</p>
            <div className={s.actions}>
              <Link href="/connect" className={s.primary}>
                {c.ctaConnect}
                <ArrowRight aria-hidden size={20} strokeWidth={2.4} />
              </Link>
              <Link href="/irrigation" className={s.secondary}>{c.ctaIrrigation}</Link>
            </div>
          </motion.div>
          <motion.p className={s.hint} style={still ? { opacity: 1, visibility: "visible" } : { opacity: copyOpacity, visibility: copyShown }}>
            <ArrowDown aria-hidden size={18} strokeWidth={2.2} />
            {c.hint}
          </motion.p>
        </div>
        <motion.div className={s.bed} style={still ? { opacity: 1 } : { opacity: bedOpacity }}>
          {still && poster("probe", s.bedStill, true)}
          <motion.div className={s.soil} aria-hidden style={still ? { opacity: 1 } : { opacity: soil }} />
          <motion.svg ref={threads} className={s.threads} aria-hidden>
            {[0, 1, 2, 3].map((i) => <motion.path key={i} style={{ pathLength: drawn }} />)}
          </motion.svg>
          <Readings progress={scrollYProgress} still={still} />
        </motion.div>
      </div>
    </section>
  );
}
