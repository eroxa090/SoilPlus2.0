"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { useUser } from "@/components/UserProvider";
import { useLang } from "@/components/LanguageProvider";
import PageHeader from "@/components/PageHeader";
import { AnimatedNumber, Reveal, StaggerItem, StaggerList } from "@/components/motion/Motion";
import { SHOP } from "@/lib/i18n/pages/shop";
import { apiErrorText } from "@/lib/i18n/errors";

const UNIT_PRICE = 70;

export default function ShopPage() {
  const { user, loading, refresh } = useUser();
  const { lang } = useLang();
  const t = SHOP[lang];
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Kazakhstan");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ id: string; totalUsd: number } | null>(null);

  const total = UNIT_PRICE * Math.max(1, Math.min(100, quantity || 1));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!user) {
      setError(t.loginFirst);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, country, city, address, quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(apiErrorText(lang, data, t.failed));
        return;
      }
      setPlaced({ id: data.order.id, totalUsd: data.order.totalUsd });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap pb-20">
      <PageHeader place="shop" title={t.title} lead={t.lead} />

      <section className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Reveal>
            <Image
              src="/soilplus-device.jpg"
              alt={t.photoAlt}
              width={1200}
              height={1600}
              priority
              className="aspect-[4/5] w-full rounded-lg object-cover object-[50%_72%]"
              sizes="(max-width: 1024px) 100vw, 640px"
            />
          </Reveal>

          <p className="mt-8 flex flex-wrap items-baseline gap-3">
            <span className="text-8xl font-extrabold leading-none tracking-[-0.03em]">${UNIT_PRICE}</span>
            <span className="text-xl text-ink-500">{t.perKit}</span>
          </p>

          <StaggerList className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {t.features.map(([title, body]) => (
              <StaggerItem key={title} className="border-t border-ink-900/20 pt-3">
                <h3 className="text-[22px]">{title}</h3>
                <p className="mt-1 text-ink-700">{body}</p>
              </StaggerItem>
            ))}
          </StaggerList>

          <Reveal className="card mt-12">
            <div className="p-6 sm:p-8">
              <h3 className="text-[28px]">{t.inBox}</h3>
              <ul className="mt-4 space-y-2.5 text-ink-700">
                {t.included.map((x) => (
                  <li key={x} className="flex items-start gap-2.5 border-b border-ink-900/15 pb-2 last:border-0">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" strokeWidth={2.5} />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>

        {/* ORDER FORM — a shipping label */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal x={30} className="card p-6 sm:p-9">
            <h2 className="text-[34px]">
              {t.orderTitle}
            </h2>

            {placed ? (
              <OrderSuccess order={placed} t={t} />
            ) : (
              <>
                {!user && !loading && (
                  <p className="mt-4 rounded-md bg-amber-50 p-4 text-ink-700">
                    {t.needLogin(
                      <Link key="l" href="/login?next=/shop" className="link-quiet min-h-0">{t.login}</Link>,
                      <Link key="s" href="/signup?next=/shop" className="link-quiet min-h-0">{t.signup}</Link>,
                    )}
                  </p>
                )}

                <form className="mt-5 space-y-4" onSubmit={submit}>
                  <Field label={t.quantity}>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="input font-mono"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t.country}>
                      <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} required className="input" autoComplete="country-name" />
                    </Field>
                    <Field label={t.city}>
                      <input type="text" value={city} onChange={(e) => setCity(e.target.value)} required className="input" autoComplete="address-level2" />
                    </Field>
                  </div>
                  <Field label={t.address}>
                    <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} required className="input" autoComplete="street-address" />
                  </Field>
                  <Field label={t.phone}>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="+7 …" className="input font-mono" autoComplete="tel" />
                  </Field>

                  <div className="flex items-center justify-between border-y border-ink-900 py-3">
                    <span className="text-xl font-bold">{t.total}</span>
                    <span className="text-[40px] font-extrabold leading-none">
                      $<AnimatedNumber value={total} locale="en-US" />
                    </span>
                  </div>

                  {error && (
                    <div role="alert" className="flex items-start gap-2 rounded-md border border-ember-500/40 bg-ember-50 p-3 text-sm text-ember-600">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" disabled={busy || !user} className="btn btn-ember w-full  disabled:opacity-50">
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t.placing}
                      </>
                    ) : (
                      t.order(total)
                    )}
                  </button>

                  <p className="text-sm text-ink-500">{t.payNote}</p>
                </form>
              </>
            )}
          </Reveal>

          <p className="mt-5 text-ink-700">{t.handmade}</p>
        </div>
      </section>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

function OrderSuccess({
  order,
  t,
}: {
  order: { id: string; totalUsd: number };
  t: (typeof SHOP)["ru"];
}) {
  return (
    <div className="mt-5 space-y-4">
      <div className="rounded-md bg-leaf-50 p-5">
        <p className="inline-block rounded-sm border border-leaf-600 px-2.5 py-1 font-extrabold text-sm text-leaf-700">
          {t.successTitle}
        </p>
        <p className="mt-3 text-sm text-ink-700">{t.successBody}</p>
        <dl className="mt-3 grid gap-1 font-mono text-xs text-ink-500">
          <div>
            {t.orderNo}: <span className="text-ink-900">{order.id.slice(0, 8)}</span>
          </div>
          <div>
            {t.sum}: <span className="text-ink-900">${order.totalUsd}</span>
          </div>
        </dl>
      </div>
      <Link href="/profile" className="btn btn-primary group w-full">
        {t.toProfile}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
      </Link>
    </div>
  );
}
