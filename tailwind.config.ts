import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#EAF4FF",
        surface: "#FFFFFF",
        hairline: "#D5E2F5",
        primary: "#1B2A4A",
        secondary: "#64748B",
        ink: "#1B2A4A",
        accent: "#2F8CFF",
        impact: "#22C55E",
        amber: "#FFB020",
        sky: "#2F8CFF",
        sun: "#FFD23F",
        mint: "#22C55E",
        coral: "#FF6B5E",
        grape: "#8B5CF6",
        rarity: {
          common: "#7B8BA8",
          rare: "#2F8CFF",
          epic: "#8B5CF6",
          legendary: "#F59E0B",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        arabic: ["var(--font-arabic)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        toy: "0 4px 0 0 #1B2A4A",
        "toy-sm": "0 3px 0 0 #1B2A4A",
        "toy-lg": "0 6px 0 0 #1B2A4A",
        pop: "0 14px 34px rgba(47, 140, 255, 0.3)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};

export default config;
