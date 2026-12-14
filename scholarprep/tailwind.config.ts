import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        carbon: "#18181B",
        cobalt: "#2563EB",
        "cobalt-soft": "#EFF6FF",
        line: "#E4E4E7",
        muted: "#52525B",
        crimson: "#E11D48",
        "crimson-soft": "#FFF1F2",
        navy: "#2563EB",
        "navy-deep": "#18181B",
        "navy-soft": "#EFF6FF",
        emerald: "#059669",
        "emerald-deep": "#047857",
        ink: "#09090B",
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
        card: "0 1px 2px rgba(9,9,11,0.04), 0 14px 32px -24px rgba(9,9,11,0.22)",
        lift: "0 2px 6px rgba(9,9,11,0.05), 0 32px 64px -32px rgba(9,9,11,0.28)",
        navy: "0 10px 24px -16px rgba(24,24,27,0.55), inset 0 1px 0 rgba(255,255,255,0.12)",
        accent: "0 10px 24px -16px rgba(37,99,235,0.6), inset 0 1px 0 rgba(255,255,255,0.16)",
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
