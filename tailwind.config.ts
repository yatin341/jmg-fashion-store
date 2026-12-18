import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        brand: ["var(--font-brand)", "sans-serif"],
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "sans-serif"],
      },
      colors: {
        brand: {
          black: "#151413",
          charcoal: "#1c1c1c",
          stone: "#f5f5f5",
          border: "#e4e4e4",
          muted: "#66625c",
          crimson: "#c92027",
        },
      },
    },
  },
  plugins: [],
};

export default config;
