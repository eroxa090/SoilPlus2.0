import Image from "next/image";
import { Parallax } from "@/components/motion/Motion";

/** Frames of the landing page's own 3D aul, one viewpoint per page (see scripts/hero-aul/README.md). */
export type Place =
  | "about" | "auth" | "chat" | "connect" | "dashboard" | "diagnose"
  | "forecast" | "heritage" | "irrigation" | "profile" | "shop" | "weather";

// Where the subject of a frame sits, when the middle of it is not the place to look
const FOCUS: Partial<Record<Place, string>> = {
  shop: "sm:object-[50%_22%]",
  weather: "sm:object-[50%_88%]",
  dashboard: "sm:object-[50%_40%]",
};

/**
 * What every inner page opens with: its own place in the aul, the title set on
 * the sky, and an optional slot on the right for status or a button. Sits first
 * inside a `.wrap` and bleeds to the window's edges; the site header lies over it.
 */
export default function PageHeader({
  place,
  title,
  lead,
  aside,
}: {
  place: Place;
  title: React.ReactNode;
  lead?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <header className="bleed relative isolate flex min-h-[400px] flex-col justify-end overflow-hidden bg-ink-900 pb-9 pt-28 text-[#FBF4E6] sm:min-h-[460px] sm:pb-12">
      <Parallax distance={70}>
        <Image src={`/images/aul/${place}.webp`} alt="" fill priority sizes="100vw" className={`object-cover object-[72%_60%] ${FOCUS[place] ?? "sm:object-[50%_62%]"}`} />
      </Parallax>
      <div aria-hidden className="page-shade absolute inset-0 -z-10" />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[46rem]">
          <h1 className="text-[clamp(38px,4.7vw,72px)] leading-none tracking-[-0.022em]">{title}</h1>
          {lead && <p className="mt-4 max-w-[36em] text-[clamp(18px,1.45vw,22px)] leading-snug">{lead}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}
