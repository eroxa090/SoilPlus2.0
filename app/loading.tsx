import { Seeds } from "@/components/motion/Motion";
import { getLang } from "@/lib/i18n/server";

/** Shown while a route loads. Dark, like the picture every page opens with. */
export default async function Loading() {
  const lang = await getLang();
  return (
    <main aria-busy="true" className="grid min-h-[100svh] place-items-center bg-ink-900 text-[#FBF4E6]">
      <p role="status" className="flex items-center gap-4 text-xl font-bold">
        <Seeds />
        {lang === "ru" ? "Загружаем…" : "Loading…"}
      </p>
    </main>
  );
}
