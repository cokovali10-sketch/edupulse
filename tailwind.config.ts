import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--c-bg) / <alpha-value>)",
        "bg-alt": "rgb(var(--c-bg-alt) / <alpha-value>)",
        sidebar: "rgb(var(--c-sidebar) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        elevated: "rgb(var(--c-elevated) / <alpha-value>)",
        border: "rgb(var(--c-border) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        ink: "rgb(var(--c-text) / <alpha-value>)",
        "ink-2": "rgb(var(--c-text-2) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        primary: "rgb(var(--c-primary) / <alpha-value>)",
        "on-primary": "rgb(var(--c-on-primary) / <alpha-value>)",
        secondary: "rgb(var(--c-secondary) / <alpha-value>)",
        accent: "rgb(var(--c-accent) / <alpha-value>)",
        coral: "rgb(var(--c-coral) / <alpha-value>)",
        gold: "rgb(var(--c-gold) / <alpha-value>)",
        sky: "rgb(var(--c-sky) / <alpha-value>)",
        success: "rgb(var(--c-success) / <alpha-value>)",
        warning: "rgb(var(--c-warning) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.06em" }],
        display: ["clamp(2.5rem, 5.2vw, 4.75rem)", { lineHeight: "0.98", letterSpacing: "-0.035em" }],
      },
      borderRadius: {
        xl2: "1.35rem",
        xl3: "1.85rem",
      },
      boxShadow: {
        soft: "0 24px 64px -30px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgb(var(--c-accent) / 0.08)",
        glow: "0 0 0 1px rgb(var(--c-primary) / 0.36), 0 18px 50px -18px rgb(var(--c-primary) / 0.38)",
      },
      backgroundImage: {
        "grid-fade":
          "linear-gradient(to right, rgb(var(--grid-line) / 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgb(var(--grid-line) / 0.04) 1px, transparent 1px)",
        aurora:
          "radial-gradient(55% 55% at 12% 8%, rgb(var(--c-primary) / 0.16), transparent 62%), radial-gradient(50% 50% at 88% 12%, rgb(var(--c-secondary) / 0.14), transparent 60%), radial-gradient(55% 55% at 50% 100%, rgb(var(--c-sky) / 0.10), transparent 65%)",
      },
      animation: {
        "fade-up": "fadeUp .45s cubic-bezier(.22,1,.36,1) both",
        "fade-in": "fadeIn .35s ease both",
        shimmer: "shimmer 1.8s linear infinite",
        float: "float 7s ease-in-out infinite",
        "aurora-drift": "auroraDrift 16s ease-in-out infinite alternate",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        shimmer: {
          "0%": { backgroundPosition: "-700px 0" },
          "100%": { backgroundPosition: "700px 0" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        auroraDrift: {
          "0%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "100%": { transform: "translate3d(2%, -2%, 0) scale(1.06)" },
        },
      },
      screens: {
        xs: "420px",
      },
    },
  },
  plugins: [],
};

export default config;
