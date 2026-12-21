"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/components/ui";

export function EduPulseLogo({
  variant = "full",
  subtitle,
  className,
}: {
  variant?: "full" | "compact" | "hero";
  subtitle?: string;
  className?: string;
}) {
  const iconSize = variant === "hero" ? 46 : variant === "compact" ? 36 : 38;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className={cn("group inline-flex items-center gap-3 select-none", className)}
    >
      <motion.span
        whileHover={{ rotate: 8, scale: 1.06 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: "spring", stiffness: 360, damping: 22 }}
        style={{ width: iconSize, height: iconSize }}
        className="surface-metallic relative flex shrink-0 items-center justify-center rounded-xl"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-tr from-primary/20 via-transparent to-secondary/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <svg viewBox="0 0 40 40" className="relative z-10 h-[72%] w-[72%]" fill="none" aria-hidden>
          <defs>
            <linearGradient id="ep6-grad" x1="5" y1="6" x2="35" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgb(var(--c-primary))" />
              <stop offset="100%" stopColor="rgb(var(--c-secondary))" />
            </linearGradient>
          </defs>
          {/* Open precision orbital arc */}
          <path
            d="M30.5 11.2A13.5 13.5 0 1 0 32.8 24.5"
            stroke="url(#ep6-grad)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Minimalist crystal diamond core */}
          <path
            d="M20 12.2L26.5 20L20 27.8L13.5 20L20 12.2Z"
            fill="url(#ep6-grad)"
            fillOpacity="0.22"
            stroke="rgb(var(--c-text))"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Orbital node */}
          <circle cx="32" cy="17.5" r="2.6" fill="rgb(var(--c-secondary))" />
        </svg>
      </motion.span>

      {variant !== "compact" && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-2 font-display font-semibold tracking-[-0.025em] text-ink">
            <span className={variant === "hero" ? "text-xl" : "text-[15px]"}>EduPulse</span>
            <span className="rounded-md border border-primary/35 bg-primary/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-primary">
              6.0
            </span>
          </div>
          {subtitle && <div className="truncate text-[11px] text-ink-2">{subtitle}</div>}
        </div>
      )}
    </motion.div>
  );
}
