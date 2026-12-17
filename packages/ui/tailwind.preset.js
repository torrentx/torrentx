// Theme tokens: colors come from CSS variables set per <html data-theme / data-accent> in src/theme.css.

// The canvas palette; values per theme live in src/theme.css.
const UI = [
  "bg",
  "chrome",
  "chrome-2",
  "surface",
  "surface-2",
  "surface-3",
  "border",
  "border-strong",
  "text",
  "text-2",
  "text-3",
  "accent",
  "accent-soft",
  "accent-line",
  "amber",
  "amber-soft",
  "cyan",
  "cyan-soft",
  "red",
  "red-soft",
  "violet",
  "violet-soft",
  "green",
  "green-soft",
];

export default {
  theme: {
    extend: {
      colors: {
        ui: Object.fromEntries(UI.map((name) => [name, `rgb(var(--ui-${name}) / <alpha-value>)`])),
      },
      fontFamily: {
        ui: ["-apple-system", "BlinkMacSystemFont", '"Inter Variable"', "Inter", "system-ui", "sans-serif"],
        code: ['"JetBrains Mono Variable"', '"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      // Entrances only: overlays arrive from their anchor and leave at once (exits are faster than entrances).
      // `scale` / `translate` are the individual properties, so they compose with a centring `-translate-x-1/2`.
      // Under reduced motion theme.css swaps every entrance for a plain fade.
      keyframes: {
        "caret-blink": {
          "0%,70%,100%": { opacity: "1" },
          "20%,50%": { opacity: "0" },
        },
        "fade-in": { from: { opacity: "0" } },
        "pop-in": { from: { opacity: "0", scale: "0.96", translate: "0 -4px" } },
        "rise-in": { from: { opacity: "0", scale: "0.98", translate: "0 10px" } },
        "drawer-in": { from: { translate: "-100% 0" } },
        "banner-in": { from: { opacity: "0", clipPath: "inset(0 0 100% 0)" } },
      },
      animation: {
        "caret-blink": "caret-blink 1.25s ease-out infinite",
        "fade-in": "fade-in 160ms ease-out",
        "pop-in": "pop-in 160ms cubic-bezier(0.16, 1, 0.3, 1)",
        "rise-in": "rise-in 220ms cubic-bezier(0.16, 1, 0.3, 1)",
        "drawer-in": "drawer-in 240ms cubic-bezier(0.16, 1, 0.3, 1)",
        "banner-in": "banner-in 200ms cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
};
