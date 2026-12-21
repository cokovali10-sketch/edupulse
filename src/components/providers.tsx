"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { translate, type I18nKey, type Locale } from "@/lib/i18n";

// ── Theme ────────────────────────────────────────────────────────────────────

export type Theme = "dark" | "light";
export type Concept = "aurora" | "cosmic" | "arctic";

interface ThemeCtx {
  theme: Theme;
  concept: Concept;
  locale: Locale;
  toggle: () => void;
  setTheme: (t: Theme) => void;
  setConcept: (c: Concept) => void;
  setLocale: (l: Locale) => void;
  t: (key: I18nKey) => string;
}

const ThemeContext = createContext<ThemeCtx>({
  theme: "dark",
  concept: "cosmic",
  locale: "ru",
  toggle: () => {},
  setTheme: () => {},
  setConcept: () => {},
  setLocale: () => {},
  t: (k) => translate("ru", k),
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function useI18n() {
  const { locale, setLocale, t } = useContext(ThemeContext);
  return { locale, setLocale, t };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [concept, setConceptState] = useState<Concept>("cosmic");
  const [locale, setLocaleState] = useState<Locale>("ru");

  useEffect(() => {
    const storedT = (localStorage.getItem("edupulse-theme") as Theme | null) || null;
    const storedL = (localStorage.getItem("edupulse-locale") as Locale | null) || null;
    const initialT: Theme = storedT === "light" || storedT === "dark" ? storedT : "dark";
    const initialL: Locale = storedL === "ru" || storedL === "kz" || storedL === "en" ? storedL : "ru";
    setThemeState(initialT);
    setConceptState("cosmic");
    setLocaleState(initialL);
    document.documentElement.dataset.theme = initialT;
    document.documentElement.dataset.concept = "cosmic";
    document.documentElement.lang = initialL === "kz" ? "kk" : initialL;
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    document.documentElement.lang = l === "kz" ? "kk" : l;
    try {
      localStorage.setItem("edupulse-locale", l);
    } catch {
      /* storage disabled */
    }
  }, []);

  const t = useCallback((key: I18nKey) => translate(locale, key), [locale]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("edupulse-theme", t);
    } catch {
      /* storage disabled */
    }
  }, []);

  const setConcept = useCallback((c: Concept) => {
    setConceptState(c);
    document.documentElement.dataset.concept = c;
    try {
      localStorage.setItem("edupulse-concept", c);
    } catch {
      /* storage disabled */
    }
  }, []);

  const toggle = useCallback(() => setTheme(theme === "dark" ? "light" : "dark"), [theme, setTheme]);

  const value = useMemo(
    () => ({ theme, concept, locale, toggle, setTheme, setConcept, setLocale, t }),
    [theme, concept, locale, toggle, setTheme, setConcept, setLocale, t],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// ── Toasts ───────────────────────────────────────────────────────────────────

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastCtx {
  toast: (message: string, kind?: ToastKind) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastCtx>({ toast: () => {}, success: () => {}, error: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

let toastSeq = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setItems((arr) => arr.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const id = toastSeq++;
      setItems((arr) => [...arr.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === "error" ? 6000 : 4000);
    },
    [dismiss],
  );

  const value = useMemo<ToastCtx>(
    () => ({
      toast,
      success: (m: string) => toast(m, "success"),
      error: (m: string) => toast(m, "error"),
    }),
    [toast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="glass-strong pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 shadow-soft"
              role={t.kind === "error" ? "alert" : "status"}
            >
              {t.kind === "success" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              ) : t.kind === "error" ? (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              ) : (
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
              )}
              <p className="flex-1 text-sm leading-snug">{t.message}</p>
              <button className="btn-icon -mr-1 -mt-1 h-7 w-7" onClick={() => dismiss(t.id)} aria-label="Закрыть уведомление">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}
