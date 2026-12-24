import Image from "next/image";

/** Sign-in, sign-up and password pages: a plain sheet in front of the evening aul. */
export default function AuthCard({
  title,
  sub,
  children,
  footer,
}: {
  title: string;
  sub: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <main className="wrap relative isolate flex min-h-[100svh] items-center overflow-hidden bg-ink-900 pb-14 pt-28">
      <Image src="/images/aul/auth.webp" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[80%_50%]" />
      <div aria-hidden className="page-shade absolute inset-0 -z-10" />
      <div className="w-full max-w-[460px] rounded-lg bg-white p-6 shadow-card-hover sm:p-9">
        <h1 className="text-[38px] leading-none text-ink-900">{title}</h1>
        <p className="mb-7 mt-3 text-ink-500">{sub}</p>
        {children}
        <div className="mt-7 border-t border-ink-900/15 pt-5 text-ink-500">{footer}</div>
      </div>
    </main>
  );
}

export function Field({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 font-bold text-ink-700">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}
