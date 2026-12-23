import type { Metadata, Viewport } from "next";
import { Alegreya_Sans } from "next/font/google";
import { SensorProvider } from "@/components/SensorProvider";
import { UserProvider } from "@/components/UserProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { MotionProvider } from "@/components/motion/Motion";
import SiteHeader from "@/components/nav/SiteHeader";
import Footer from "@/components/nav/Footer";
import { DICTS } from "@/lib/i18n/dict";
import { getLang } from "@/lib/i18n/server";
import "./globals.css";

/** One face for the whole site. Carries the Kazakh letters (ә ғ қ ң ө ұ ү һ і). */
const alegreya = Alegreya_Sans({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["500", "700", "800"],
  display: "swap",
  variable: "--font-aul",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = DICTS[await getLang()];
  return {
    title: { default: t.meta.title, template: "%s · SoilPlus" },
    description: t.meta.description,
    applicationName: "SoilPlus",
    keywords: [
      "SoilPlus",
      "precision agriculture",
      "ESP32",
      "Kazakhstan",
      "irrigation",
      "soil moisture",
      "plant disease AI",
      "crop yield prediction",
    ],
  };
}

export const viewport: Viewport = {
  themeColor: "#1D140C",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      className={alegreya.variable}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-paper antialiased">
        <LanguageProvider initialLang={lang}>
          <MotionProvider>
            <UserProvider>
              <SensorProvider>
                <SiteHeader />
                {/* clip: slide-in reveals start off-canvas and must not widen the page */}
                <div className="overflow-x-clip">{children}</div>
                <Footer />
              </SensorProvider>
            </UserProvider>
          </MotionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
