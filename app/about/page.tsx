import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { CountUp, Parallax, Reveal, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { getLang } from "@/lib/i18n/server";
import { ABOUT } from "@/lib/i18n/pages/about";

export async function generateMetadata(): Promise<Metadata> {
  const t = ABOUT[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function AboutPage() {
  const lang = await getLang();
  const t = ABOUT[lang];

  return (
    <main className="wrap pb-20">
      <PageHeader place="about" title={t.title} lead={t.subtitle} />

      {/* HERO */}
      <section className="mt-10 grid items-start gap-12 lg:grid-cols-[1.15fr_1fr]">
        <Reveal>
          <p className="text-[clamp(21px,1.8vw,27px)] leading-snug">{t.intro}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/shop" className="btn btn-ember group">
              {t.buy}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
            </Link>
            <Link href="/chat" className="link-quiet">
              {t.ask}
            </Link>
          </div>

          <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-8">
            {t.stats.map((s) => (
              <div key={s.l} className="flex flex-col-reverse justify-end border-t border-ink-900/20 pt-3">
                <dt className="mt-1 text-ink-500">{s.l}</dt>
                <dd className="text-[clamp(44px,4.6vw,72px)] font-extrabold leading-none tracking-[-0.03em]">
                  <CountUp value={s.v} />
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <Reveal>
          <figure>
            <Image
              src="/soilplus-device.jpg"
              alt={t.photoAlt}
              width={1200}
              height={1600}
              className="aspect-[4/5] w-full rounded-lg object-cover object-[50%_72%]"
              sizes="(max-width: 1024px) 100vw, 46vw"
            />
            <figcaption className="mt-3 text-ink-500">{t.photoCaption}</figcaption>
          </figure>
        </Reveal>
      </section>

      {/* PROBLEM + HYPOTHESIS */}
      <section className="mt-24 sm:mt-28 grid gap-6 lg:grid-cols-2">
        <Reveal className="card p-7 sm:p-9">
          <h2 className="text-[32px]">{t.problem}</h2>
          <p className="mt-4 text-ink-700">{t.problemP1}</p>
          <p className="mt-3 text-ink-700">{t.problemP2}</p>
        </Reveal>
        <Reveal delay={0.08} className="rounded-lg bg-ink-900 p-7 text-[#FBF4E6] sm:p-9">
          <h2 className="text-[32px]">{t.hypothesis}</h2>
          <p className="mt-4 text-[#E6DAC5]">{t.hypothesisP}</p>
          <p className="mt-5 text-[22px] font-extrabold">
            V = ΔW × НВ × D × ρ × S × K<sub>pH</sub> × K<sub>EC</sub>
          </p>
          <p className="mt-3 text-sm text-[#E6DAC5]">{t.formulaNote}</p>
        </Reveal>
      </section>

      {/* HARDWARE */}
      <section className="mt-24 sm:mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.hwTitle}</h2>
        </Reveal>
        <Reveal className="mt-8">
          <table className="w-full border-collapse text-left">
            <tbody>
              {t.hardware.map(([name, role]) => (
                <tr key={name} className="border-b border-ink-900/15 first:border-t">
                  <td className="py-3 pr-4 text-xl font-extrabold">{name}</td>
                  <td className="py-3 text-right text-ink-700">{role}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-5 max-w-[46em] text-ink-700">{t.hwNote}</p>
        </Reveal>
      </section>

      {/* ALGORITHM */}
      <section className="mt-24 sm:mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.algoTitle}</h2>
        </Reveal>
        <StaggerList ordered className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {t.algo.map((step, i) => (
            <StaggerItem key={step} className="border-t border-ink-900/20 pt-3">
              <span className="text-[34px] font-extrabold leading-none text-ember-500">{i + 1}</span>
              <p className="mt-2 text-lg">{step}</p>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>

      {/* ACCURACY */}
      <section className="mt-24 sm:mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.accTitle}</h2>
        </Reveal>
        <Reveal className="card mt-8 overflow-x-auto">
          <table className="w-full min-w-[480px]">
            <thead>
              <tr className="border-b border-ink-900/80 text-left text-sm text-ink-500">
                {t.accCols.map((c) => (
                  <th key={c} className="px-6 py-3 font-bold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.accuracy.map(([metric, value, limit]) => (
                <tr key={metric} className="border-b border-ink-900/10 last:border-0">
                  <td className="px-6 py-4 text-xl font-extrabold">{metric}</td>
                  <td className="px-6 py-4 font-mono text-xl font-extrabold text-leaf-700">{value}</td>
                  <td className="px-6 py-4 font-mono text-ink-500">{limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
        <p className="mt-4 max-w-[52em] text-sm text-ink-500">{t.accNote}</p>
      </section>

      {/* FIELD TEST */}
      <section className="mt-24 sm:mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.fieldTitle}</h2>
        </Reveal>
        <Reveal className="mt-8">
          <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {t.field.map(([k, v]) => (
              <div key={k} className="border-t border-ink-900/20 py-4">
                <dt className="text-ink-500">{k}</dt>
                <dd className="text-xl font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <StaggerList className="mt-6 grid gap-5 sm:grid-cols-3">
          {t.outcomes.map((o) => (
            <StaggerItem key={o.l} className="rounded-lg bg-leaf-100 p-6">
              <p className="text-[44px] font-extrabold leading-none">{o.v}</p>
              <p className="mt-2 font-bold">{o.l}</p>
              <p className="text-sm text-ink-700">{o.s}</p>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>

      {/* ECONOMY */}
      <section className="mt-24 sm:mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.econTitle}</h2>
        </Reveal>
        <Reveal className="card mt-8 grid gap-10 p-7 sm:p-9 lg:grid-cols-2">
          {[
            [t.proto, t.protoList],
            [t.effect, t.effectList],
          ].map(([title, list]) => (
            <div key={title as string}>
              <p className="text-2xl font-extrabold">{title as string}</p>
              <ul className="mt-3 space-y-2.5 text-ink-700">
                {(list as string[]).map((x) => (
                  <li key={x} className="flex gap-2.5 border-b border-ink-900/15 pb-2 last:border-0">
                    <span className="text-ember-500">•</span>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Reveal>
      </section>

      {/* TEAM — signatures */}
      <section id="team" className="mt-24 sm:mt-28 scroll-mt-28">
        <Reveal>
          <h2 className="text-[clamp(34px,3.8vw,58px)] leading-none">{t.teamTitle}</h2>
        </Reveal>
        <StaggerList className="mt-7 grid gap-5 sm:grid-cols-2">
          {t.team.map((p) => (
            <StaggerItem key={p.name} className="card p-7">
              <span className="chip chip-ghost">{t.cofounder}</span>
              <p className="mt-4 text-[36px] font-extrabold leading-none">{p.name}</p>
              <p className="mt-3 text-ink-700">{p.note}</p>
            </StaggerItem>
          ))}
        </StaggerList>
        <p className="mt-4 text-sm text-ink-500">{t.teamFoot}</p>
      </section>

      <section className="bleed relative isolate -mb-20 mt-28 flex min-h-[520px] items-end overflow-hidden bg-ink-900 py-14 text-[#FBF4E6]">
        <Parallax distance={80}>
          <Image src="/images/aul/connect.webp" alt="" fill sizes="100vw" className="object-cover object-[72%_50%]" />
        </Parallax>
        <div aria-hidden className="page-shade absolute inset-0 -z-10" />
        <Reveal>
          <h2 className="max-w-[13em] text-[clamp(34px,4.2vw,66px)] leading-none">{t.ctaTitle}</h2>
          <p className="mt-4 max-w-[32em] text-xl">{t.ctaBody}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-felt">
              {t.ctaBuy}
              <ArrowRight aria-hidden className="h-5 w-5" strokeWidth={2.2} />
            </Link>
            <Link href="/chat" className="btn btn-line">{t.ask}</Link>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
