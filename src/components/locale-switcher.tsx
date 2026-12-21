"use client";

import React from "react";
import { LOCALE_LABELS, type Locale } from "@/lib/i18n";
import { useI18n } from "@/components/providers";
import { playGlassTap } from "@/lib/sound";

export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  return (
    <div
      role="group"
      aria-label="Выбор языка"
      className={`surface-solid inline-flex items-center gap-0.5 rounded-xl p-0.5 text-[11px] ${className}`}
    >
      {(["ru", "kz", "en"] as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => {
            playGlassTap();
            setLocale(l);
          }}
          className={`rounded-lg px-2 py-1 font-semibold transition-colors ${
            locale === l ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
