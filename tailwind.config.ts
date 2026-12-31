import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "var(--bg-paper)",
          elevated: "var(--bg-elevated)",
          muted: "var(--bg-muted)",
        },
        ink: {
          DEFAULT: "var(--ink-primary)",
          soft: "var(--ink-soft)",
          faint: "var(--ink-faint)",
        },
        sketch: {
          rose: "#e1306c",
          coral: "#f77737",
          amber: "#f59e0b",
          violet: "#833ab4",
          sage: "#3d7a5a",
        },
      },
      fontFamily: {
        serif: ["Georgia", "Iowan Old Style", "Cambria", "Times New Roman", "serif"],
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "Liberation Mono",
          "monospace",
        ],
      },
      boxShadow: {
        sketch: "3px 3px 0px var(--ink-primary)",
        "sketch-sm": "2px 2px 0px var(--ink-primary)",
        "sketch-lg": "5px 5px 0px var(--ink-primary)",
        "sketch-rose": "3px 3px 0px #e1306c",
      },
      keyframes: {
        "draw-line": {
          "0%": { strokeDashoffset: "1000" },
          "100%": { strokeDashoffset: "0" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0px) rotate(var(--tw-rotate, 0deg))" },
          "50%": { transform: "translateY(-6px) rotate(var(--tw-rotate, 0deg))" },
        },
      },
      animation: {
        "draw-line": "draw-line 1.4s ease-out forwards",
        "float-slow": "float-slow 5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
