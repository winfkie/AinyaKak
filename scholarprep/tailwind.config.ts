import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

/**
 * Palet "Warm Editorial Academic".
 * Token lama (carbon/cobalt/navy) dipertahankan sebagai alias agar komponen
 * yang sudah ada otomatis mengikuti palet baru.
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FAF9F6",
        carbon: "#1C1917",
        "carbon-hover": "#292524",
        cobalt: "#0F766E",
        "cobalt-deep": "#115E59",
        "cobalt-soft": "#F0FDFA",
        line: "#E7E5E4",
        muted: "#57534E",
        ink: "#1C1917",
        emerald: "#15803D",
        "emerald-700": "#047857",
        "emerald-deep": "#166534",
        "emerald-soft": "#F0FDF4",
        amber: "#D97706",
        "amber-soft": "#FFFBEB",
        crimson: "#E11D48",
        "crimson-soft": "#FFF1F2",
        navy: "#0F766E",
        "navy-deep": "#1C1917",
        "navy-soft": "#F0FDFA",
        zinc: colors.stone,
        slate: colors.stone,
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        serif: [
          "var(--font-serif)",
          "Iowan Old Style",
          "Palatino Linotype",
          "Palatino",
          "Georgia",
          "serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,25,23,0.04), 0 14px 32px -26px rgba(28,25,23,0.28)",
        lift: "0 2px 6px rgba(28,25,23,0.05), 0 32px 64px -34px rgba(28,25,23,0.32)",
        navy: "0 10px 24px -16px rgba(28,25,23,0.55), inset 0 1px 0 rgba(255,255,255,0.12)",
        accent: "0 10px 24px -16px rgba(15,118,110,0.55), inset 0 1px 0 rgba(255,255,255,0.16)",
        warm: "0 18px 40px -30px rgba(120,83,45,0.35)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        blink: {
          "0%, 80%, 100%": { opacity: "0.25", transform: "translateY(0)" },
          "40%": { opacity: "1", transform: "translateY(-2px)" },
        },
        sweep: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      animation: {
        "fade-up": "fade-up .5s cubic-bezier(.16,1,.3,1) both",
        "fade-in": "fade-in .35s ease-out both",
        blink: "blink 1.2s infinite",
        sweep: "sweep 1.6s ease-in-out infinite",
        float: "float 7s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
