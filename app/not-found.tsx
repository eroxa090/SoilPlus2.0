import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getLang } from "@/lib/i18n/server";

const TEXT = {
  ru: {
    title: "На этой грядке пусто",
    body: "Такой страницы нет: возможно, ссылка устарела или в адресе опечатка.",
    home: "На главную",
    connect: "Подключить датчик",
  },
  en: {
    title: "Nothing grows in this plot",
    body: "This page doesn't exist: the link may be outdated, or the address has a typo.",
    home: "Back to home",
    connect: "Connect sensor",
  },
};

export default async function NotFound() {
  const t = TEXT[await getLang()];
  return (
    <main className="wrap relative isolate flex min-h-[100svh] flex-col justify-center overflow-hidden bg-ink-900 pb-16 pt-28 text-[#FBF4E6]">
      <Image src="/images/aul/forecast.webp" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[40%_50%]" />
      <div aria-hidden className="page-shade absolute inset-0 -z-10" />
      <h1 className="max-w-[12em] text-[clamp(42px,5.5vw,84px)] leading-none">{t.title}</h1>
      <p className="mt-5 max-w-[34em] text-xl">{t.body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-felt">
          {t.home}
          <ArrowRight aria-hidden className="h-5 w-5" strokeWidth={2.2} />
        </Link>
        <Link href="/connect" className="btn btn-line">{t.connect}</Link>
      </div>
    </main>
  );
}
