import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // The colours of the aul scene: undyed wool and limewash for paper, wet
      // earth for ink, the probe's green body and ember lid, dry steppe grass.
      colors: {
        white: "#FBFAF7",
        paper: {
          DEFAULT: "#EAE7DF",
          alt:     "#DED8CE",
          white:   "#FBFAF7",
        },
        ink: {
          900: "#1D140C",
          800: "#2A1F14",
          700: "#43382D",
          500: "#5E5247",
          400: "#6B5F54", // ≥4.5:1 on paper: small labels must survive a projector
          300: "#8D8276", // ≥3:1 on paper: decorative / large text only
          200: "#C8C0B5",
          100: "#D8D2C8",
        },
        leaf: {
          50:  "#EAF0E1",
          100: "#D9E4C9",
          200: "#B9CD9B",
          300: "#96B36F",
          400: "#6F9446",
          500: "#527A32",
          600: "#3F6326",
          700: "#324F1F",
          800: "#263C19",
          900: "#1A2911",
        },
        aqua: {
          50:  "#E6EEF0",
          100: "#CFDEE2",
          400: "#4F8492",
          500: "#326574",
          600: "#254D59",
        },
        amber: {
          50:  "#F6ECD8",
          100: "#EDDBB2",
          500: "#BD8425",
          600: "#7A540E", // ≥4.5:1 on paper for warning text
        },
        // The probe's lid. One accent: what is chosen, what to press
        ember: {
          50:  "#F8E6DC",
          400: "#F0632A", // on dark earth only
          500: "#BF4314",
          600: "#9C350E",
        },
      },
      fontFamily: {
        sans:    ["var(--font-aul)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-aul)", "ui-sans-serif", "system-ui", "sans-serif"],
        // figures: same face, tabular (see globals.css)
        mono:    ["var(--font-aul)", "ui-sans-serif", "system-ui", "sans-serif"],
        code:    ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      // Alegreya Sans has a small x-height, so the text steps sit higher than Tailwind's
      fontSize: {
        xs:   ["15px", "1.4"],
        sm:   ["17px", "1.45"],
        base: ["18px", "1.5"],
        lg:   ["20px", "1.45"],
        xl:   ["23px", "1.3"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(42 31 20 / 0.05), 0 10px 30px -18px rgb(42 31 20 / 0.28)",
        "card-hover": "0 2px 4px rgb(42 31 20 / 0.06), 0 18px 38px -18px rgb(42 31 20 / 0.4)",
      },
      borderRadius: {
        md:   "4px",
        lg:   "6px",
        "2xl": "8px",
        "3xl": "10px",
      },
      animation: {
        "breath":   "breath 3s ease-in-out infinite",
      },
      keyframes: {
        breath: {
          "0%,100%": { opacity: "0.5" },
          "50%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
