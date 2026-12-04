import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#06090F",
        charcoal: "#0B0F17",
        navy: "#111827"
      }
    }
  },
  plugins: []
};
export default config;
