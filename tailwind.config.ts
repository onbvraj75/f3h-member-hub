import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#060F26",
          900: "#0B1B3F",
          800: "#13275A",
          700: "#1C3573",
          600: "#2A4790",
        },
        gold: {
          50: "#FDF8EC",
          100: "#FBEFCF",
          300: "#F2C96A",
          400: "#EAB646",
          500: "#E0A526",
          600: "#C1861A",
          700: "#9A6815",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        // Landing page: Latin from Inter/Sora, Telugu script falls through to Noto Sans Telugu.
        te: ["var(--font-inter)", "var(--font-telugu)", "system-ui", "sans-serif"],
        display: ["var(--font-sora)", "var(--font-telugu)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,27,63,0.04), 0 4px 16px rgba(11,27,63,0.06)",
        glow: "0 0 0 4px rgba(224,165,38,0.18)",
      },
      keyframes: {
        rise: { "0%": { transform: "translateY(24px)", opacity: "0" }, "100%": { transform: "translateY(0)", opacity: "1" } },
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.35" } },
      },
      animation: {
        rise: "rise 0.6s cubic-bezier(0.2,0.8,0.2,1) both",
        pulseDot: "pulseDot 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
