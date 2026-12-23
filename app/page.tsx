import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AulHero from "@/components/hero/aul/AulHero";
import { CountUp, Parallax, Reveal, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { CROPS } from "@/lib/crops";
import { getDict, getLang } from "@/lib/i18n/server";

// Botanical names for the crop catalogue, keyed by crop id.
const LATIN: Record<string, string> = {
  wheat:         "Triticum aestivum",
  sunflower:     "Helianthus annuus",
  potato:        "Solanum tuberosum",
  tomato:        "Solanum lycopersicum",
  corn:          "Zea mays",
  alfalfa:       "Medicago sativa",
  cotton:        "Gossypium hirsutum",
  barley:        "Hordeum vulgare",
  soybean:       "Glycine max",
  "aport-apple": "Malus domestica ‘Aport’",
  tulipa:        "Tulipa greigii",
  saxaul:        "Haloxylon ammodendron",
};

export default async function LandingPage() {
  const lang = await getLang();
  const t = (await getDict()).home;

  return (
    <main className="overflow-x-clip">
      <AulHero />

      {/* The furrow has just darkened into this colour. */}
      <section className="wrap bg-ink-800 pb-20 pt-14 text-[#FBF4E6] sm:pb-28 sm:pt-20">
        <h2 className="max-w-[16em] text-[clamp(30px,3.2vw,50px)]">{t.statsLabel}</h2>
        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {t.stats.map((s) => (
            <div key={s.l} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 text-lg text-[#E6DAC5]">{s.l}</dt>
              <dd className="text-[clamp(52px,7.4vw,118px)] font-extrabold leading-[0.9] tracking-[-0.035em]">
                <CountUp value={s.v} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Three steps, each at its own place in the aul */}
      <section className="wrap py-20 sm:py-28">
        <Reveal className="flex flex-col gap-x-16 gap-y-4 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[12em] text-[clamp(36px,4.4vw,68px)] leading-none">{t.how.title}</h2>
          <p className="max-w-[30em] text-xl text-ink-700">{t.how.lead}</p>
        </Reveal>
        <StaggerList ordered className="mt-12 grid gap-x-6 gap-y-12 md:grid-cols-3">
          {t.how.steps.map((s) => (
            <StaggerItem key={s.href}>
              <Link href={s.href} className="group block">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-ink-900 md:aspect-[4/5]">
                  <Image
                    src={s.href === "/chat" ? "/images/aul/heritage.webp" : `/images/aul${s.href}.webp`}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.045]"
                    style={{ objectPosition: s.href === "/chat" ? "62% 50%" : "69% 50%" }}
                  />
                </span>
                <h3 className="mt-5 flex items-center gap-3 text-[34px]">
                  {s.title}
                  <ArrowRight aria-hidden className="h-7 w-7 text-ember-500 transition-transform duration-200 group-hover:translate-x-1.5" strokeWidth={2.2} />
                </h3>
                <p className="mt-2 max-w-[30em] text-ink-700">{s.desc}</p>
              </Link>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>

      {/* What the probe measures */}
      <section className="grid bg-white lg:grid-cols-[1fr_1.15fr]">
        <div className="relative min-h-[320px] overflow-hidden lg:min-h-0">
          <Image src="/images/soil.jpg" alt={t.measures.photoAlt} fill sizes="(min-width: 1024px) 46vw, 100vw" className="object-cover" />
        </div>
        <Reveal className="px-[clamp(20px,4.2vw,72px)] py-16 sm:py-24">
          <h2 className="text-[clamp(34px,3.6vw,56px)] leading-none">{t.measures.title}</h2>
          <p className="mt-5 max-w-[32em] text-xl text-ink-700">{t.measures.lead}</p>
          <table className="mt-10 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-ink-900/80 text-sm text-ink-500">
                <th className="pb-2 font-bold">{t.measures.colParam}</th>
                <th className="hidden pb-2 font-bold sm:table-cell">{t.measures.colRange}</th>
                <th className="pb-2 text-right font-bold">{t.measures.colAcc}</th>
              </tr>
            </thead>
            <tbody>
              {t.measures.rows.map((r) => (
                <tr key={r.title} className="border-b border-ink-900/15 align-baseline">
                  <td className="py-4 pr-4">
                    <p className="text-[22px] font-extrabold leading-tight">{r.title}</p>
                    <p className="mt-0.5 text-ink-500">{r.blurb}</p>
                    <p className="mt-1 text-ink-700 sm:hidden">{r.range}</p>
                  </td>
                  <td className="hidden whitespace-nowrap py-4 pr-4 text-ink-700 sm:table-cell">{r.range}</td>
                  <td className="whitespace-nowrap py-4 text-right text-[22px] font-extrabold">{r.acc}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link href="/dashboard" className="btn btn-primary mt-9">{t.measures.cta}</Link>
        </Reveal>
      </section>

      {/* Crop catalogue */}
      <section className="wrap py-20 sm:py-28">
        <Reveal className="flex flex-col gap-x-16 gap-y-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="max-w-[13em] text-[clamp(36px,4.4vw,68px)] leading-none">{t.crops.title}</h2>
            <p className="mt-5 max-w-[34em] text-xl text-ink-700">{t.crops.lead}</p>
          </div>
          <Link href="/irrigation" className="btn btn-primary shrink-0 self-start lg:self-end">
            {t.crops.cta}
            <ArrowRight aria-hidden className="h-5 w-5" strokeWidth={2.2} />
          </Link>
        </Reveal>
        <StaggerList className="mt-12 grid border-t border-ink-900/80 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
          {CROPS.map((c) => (
            <StaggerItem key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink-900/15 py-4">
              <span className="text-[26px] font-extrabold leading-tight">{lang === "ru" ? c.nameRu : c.name}</span>
              <em className="text-ink-500">{LATIN[c.id]}</em>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>

      {/* Closing: back at the garden bed, the probe within reach */}
      <section className="wrap relative isolate flex min-h-[78svh] items-end overflow-hidden bg-ink-900 py-16 text-[#FBF4E6] sm:py-24">
        <Parallax distance={90}>
          <Image src="/images/aul/shop.webp" alt="" fill sizes="100vw" className="object-cover object-[72%_50%]" />
        </Parallax>
        <div aria-hidden className="page-shade absolute inset-0 -z-10" />
        <Reveal>
          <h2 className="max-w-[11em] text-[clamp(38px,5vw,80px)] leading-none">{t.final.title}</h2>
          <ol className="mt-7 space-y-1 text-[22px] font-bold">
            {t.final.steps.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="w-[1em] text-[#E6DAC5]">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Link href="/connect" className="btn btn-felt mt-8 min-h-[54px] px-6 text-xl">
            {t.final.cta}
            <ArrowRight aria-hidden className="h-5 w-5" strokeWidth={2.2} />
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
