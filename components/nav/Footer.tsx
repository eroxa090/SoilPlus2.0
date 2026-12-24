import Link from "next/link";
import OrnamentBand from "@/components/OrnamentBand";
import { getDict } from "@/lib/i18n/server";

export default async function Footer() {
  const t = (await getDict()).footer;
  const columns = [
    {
      title: t.platform,
      items: [
        { label: t.links.dashboard,  href: "/dashboard" },
        { label: t.links.irrigation, href: "/irrigation" },
        { label: t.links.chat,       href: "/chat" },
        { label: t.links.heritage,   href: "/heritage" },
      ],
    },
    {
      title: t.device,
      items: [
        { label: t.links.connect,     href: "/connect" },
        { label: t.links.firmware,    href: "/connect#firmware" },
        { label: t.links.calibration, href: "/connect#calibration" },
      ],
    },
    {
      title: t.about,
      items: [
        { label: t.links.project, href: "/about" },
        { label: t.links.team,    href: "/about#team" },
        { label: t.links.shop,    href: "/shop" },
      ],
    },
  ];

  return (
    <footer className="bg-[#1D140C] text-[#FBF4E6]">
      <OrnamentBand height={22} className="bg-[#5B2114] text-[#EFE2C8]" />
      <div className="wrap grid grid-cols-2 gap-x-8 gap-y-10 pb-12 pt-14 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Link href="/" className="text-[27px] font-extrabold tracking-[-0.015em]">SoilPlus</Link>
          <p className="mt-3 max-w-[22em] text-[#E6DAC5]">{t.tagline}</p>
        </div>

        {columns.map((col) => (
          <div key={col.title}>
            <p className="font-bold">{col.title}</p>
            <ul className="mt-2">
              {col.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="inline-flex min-h-[38px] items-center text-[#E6DAC5] underline decoration-transparent decoration-2 underline-offset-4 transition-colors hover:text-[#FBF4E6] hover:decoration-current">
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="wrap border-t border-[#FBF4E6]/15 py-5 text-sm text-[#E6DAC5]">{t.copyright}</p>
    </footer>
  );
}
