/** @type {import('tailwindcss').Config} */

// Every semantic colour resolves through a CSS variable (index.css), so the
// `dark` class on <html> re-themes the app without touching classNames.
function themed(variable) {
  return ({ opacityValue }) =>
    opacityValue === undefined ? `rgb(var(${variable}))` : `rgb(var(${variable}) / ${opacityValue})`;
}

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Signal amber: the one accent. Never means up/down.
        brand: {
          DEFAULT: themed("--color-brand"),
          dark: themed("--color-brand-text"),
          light: themed("--color-brand-soft"),
        },
        "on-brand": themed("--color-on-brand"),
        // Cool cyan secondary, used for informational chips and glows.
        gold: {
          DEFAULT: themed("--color-info"),
          dark: themed("--color-info-text"),
          light: themed("--color-info-soft"),
        },
        up: { DEFAULT: themed("--color-up"), soft: themed("--color-up-soft") },
        down: { DEFAULT: themed("--color-down"), soft: themed("--color-down-soft") },
        warn: { DEFAULT: themed("--color-warn"), soft: themed("--color-warn-soft") },
        ink: {
          DEFAULT: themed("--color-ink"),
          soft: themed("--color-ink-soft"),
          faint: themed("--color-ink-faint"),
        },
        paper: themed("--color-bg"),
        card: themed("--color-card"),
        "card-alt": themed("--color-card-alt"),
        line: themed("--color-line"),
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ['"Space Grotesk"', "Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgb(255 255 255 / 0.03) inset, 0 8px 24px -12px rgb(0 0 0 / 0.45)",
      },
    },
  },
  plugins: [],
};
