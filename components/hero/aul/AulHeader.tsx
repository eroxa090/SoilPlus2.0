"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Lock, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useSensor } from "@/components/SensorProvider";
import { useUser } from "@/components/UserProvider";
import { useLang } from "@/components/LanguageProvider";
import { LINKS } from "@/components/nav/Navbar";
import { LANGS } from "@/lib/i18n/dict";
import s from "./aul.module.css";

/** The landing page's own header: bare over the picture, on dark earth once the picture is gone. */
export default function AulHeader() {
  const [open, setOpen] = useState(false);
  const [past, setPast] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const { status } = useSensor();
  const { user, logout } = useUser();
  const { t, lang, setLang } = useLang();
  const isOwner = !!user?.deviceOwner;
  const idle = status === "idle" || status === "closed";

  useEffect(() => {
    const hero = header.current?.parentElement;
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { rootMargin: "-72px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 1240px)");
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        toggle.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !sheet.current || !toggle.current) return;
      const stops = [toggle.current, ...sheet.current.querySelectorAll<HTMLElement>("a, button")];
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  const langSwitch = (
    <div role="group" aria-label={t.common.language} className={s.lang}>
      {LANGS.map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
  const account = user ? (
    <>
      <Link href="/profile"><UserIcon aria-hidden size={16} />{user.name.split(" ")[0]}</Link>
      <button type="button" onClick={logout}><LogOut aria-hidden size={16} />{t.common.logout}</button>
    </>
  ) : (
    <>
      <Link href="/login">{t.common.login}</Link>
      <Link href="/signup">{t.common.signup}</Link>
    </>
  );
  const connect = (
    <Link href="/connect" className={s.connect} data-status={status}>
      <i aria-hidden />
      {idle ? t.nav.connect : t.status[status]}
    </Link>
  );
  const links = LINKS.map((l) => {
    const gated = l.owner && !isOwner;
    return (
      <li key={l.href}>
        <Link href={l.href} title={gated ? t.nav.ownerOnly : undefined}>
          {gated && <Lock aria-hidden size={13} />}
          {t.nav[l.key]}
        </Link>
      </li>
    );
  });

  return (
    <header ref={header} className={s.header} data-solid={past || open ? "" : undefined}>
      <nav className={s.bar} aria-label={t.common.menu}>
        <Link href="/" className={s.logo}>
          {/* the crown of a yurt seen from below, the first thing the scene shows */}
          <svg aria-hidden viewBox="0 0 32 32" fill="none" stroke="currentColor">
            <circle cx="16" cy="16" r="13" strokeWidth="3.6" />
            <path d="M12.2 4V28M16 3V29M19.8 4V28M4 12.2H28M3 16H29M4 19.8H28" strokeWidth="1.7" />
          </svg>
          SoilPlus
        </Link>
        <ul className={s.links}>{links}</ul>
        <div className={s.right}>
          {langSwitch}
          <div className={s.account}>{account}</div>
          <span className={s.connectWide}>{connect}</span>
          <button ref={toggle} type="button" className={s.burger} aria-label={open ? t.home.aul.closeMenu : t.common.menu} aria-expanded={open} aria-controls="aul-menu" onClick={() => setOpen((v) => !v)}>
            {open ? <X aria-hidden size={24} /> : <Menu aria-hidden size={24} />}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={sheet}
            id="aul-menu"
            className={s.menu}
            initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] } }}
            exit={{ clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } }}
            onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          >
            <ul>{links}</ul>
            {connect}
            <div className={s.menuAccount}>{account}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
