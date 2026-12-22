"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FolderKanban,
  GraduationCap,
  Layers,
  Moon,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  UserRound,
} from "lucide-react";
import { useI18n, useTheme } from "@/components/providers";
import { EduPulseLogo } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ScrollProgressBar, ScrollReveal } from "@/components/motion";
import { CosmicScrollDynamic } from "@/components/three/cosmic-scroll-dynamic";

const ROLES = [
  {
    id: "STUDENT",
    label: { ru: "Ученик", kz: "Оқушы", en: "Student" },
    icon: Sparkles,
    title: {
      ru: "Персональная траектория и прогресс",
      kz: "Жеке оқу траекториясы және прогресс",
      en: "Personal learning path & mastery",
    },
    desc: {
      ru: "Интерактивная карта знаний, XP и уровни, турниры Live Academy, публичное портфолио и AI-наставник.",
      kz: "Интерактивті білім картасы, XP және деңгейлер, Live Academy турнирлері, портфолио және AI-көмекші.",
      en: "Interactive knowledge map, XP & levels, Live Academy tournaments, public portfolio, and AI mentor.",
    },
    metrics: [
      { k: "Progression", v: "XP + Levels" },
      { k: "Showcase", v: "/p/slug" },
      { k: "Assistant", v: "AI 24/7" },
    ],
    preview: ["Python Core · 67%", "Robotics Lab · 50%", "Streak · 4 days"],
  },
  {
    id: "TEACHER",
    label: { ru: "Преподаватель", kz: "Оқытушы", en: "Teacher" },
    icon: GraduationCap,
    title: {
      ru: "Быстрый журнал и проверка работ",
      kz: "Жылдам журнал және жұмыстарды тексеру",
      en: "Zero-friction attendance & grading",
    },
    desc: {
      ru: "Отметка посещаемости за секунды, проверка заданий с начислением XP и аналитика групп.",
      kz: "Секунд ішінде қатысуды белгілеу, тапсырмаларды тексеру және топтар аналитикасы.",
      en: "Mark attendance in seconds, grade submissions with XP rewards, and track cohort health.",
    },
    metrics: [
      { k: "Attendance", v: "1-click" },
      { k: "Grading", v: "XP + Feedback" },
      { k: "Alerts", v: "At-risk" },
    ],
    preview: ["Today · 4 classes", "Pending review · 4", "8 active cohorts"],
  },
  {
    id: "PARENT",
    label: { ru: "Родитель", kz: "Ата-ана", en: "Parent" },
    icon: UserRound,
    title: {
      ru: "Прозрачный контроль обучения",
      kz: "Оқу барысын ашық бақылау",
      en: "Clear visibility into progress",
    },
    desc: {
      ru: "Посещаемость, расписание, выполненные задания и мгновенные уведомления в Telegram.",
      kz: "Қатысу, сабақ кестесі, тапсырмалар және Telegram арқылы жедел хабарламалар.",
      en: "Attendance, schedule, assignments, and instant Telegram updates.",
    },
    metrics: [
      { k: "Telegram", v: "@EdupulseAiBot" },
      { k: "Schedule", v: "Live" },
      { k: "Feedback", v: "Direct" },
    ],
    preview: ["Attendance · 97%", "Teacher reviews", "Upcoming classes"],
  },
  {
    id: "ADMIN",
    label: { ru: "Администратор", kz: "Әкімші", en: "Admin" },
    icon: Layers,
    title: {
      ru: "Операционный пульт центра",
      kz: "Орталықтың операциялық пульті",
      en: "Operations command center",
    },
    desc: {
      ru: "Управление учениками, группами, курсами, расписанием, посещаемостью и отчётами.",
      kz: "Оқушыларды, топтарды, курстарды, кестені, қатысуды және есептерді басқару.",
      en: "Manage students, cohorts, courses, schedules, attendance, and exports.",
    },
    metrics: [
      { k: "Exports", v: "XLSX / CSV" },
      { k: "RBAC", v: "Scoped" },
      { k: "Schedule", v: "Multi-branch" },
    ],
    preview: ["Students & Groups", "Branch Attendance", "Excel Reports"],
  },
  {
    id: "SUPER_ADMIN",
    label: { ru: "Суперадмин", kz: "Суперадмин", en: "Super Admin" },
    icon: ShieldCheck,
    title: {
      ru: "Мультитенантная архитектура",
      kz: "Мультитенантты архитектура",
      en: "Multi-tenant platform control",
    },
    desc: {
      ru: "Управление организациями, системная аналитика, аудит действий и настройки безопасности.",
      kz: "Ұйымдарды басқару, жүйелік аналитика, әрекеттер аудиті және қауіпсіздік.",
      en: "Organization management, system analytics, audit logs, and security controls.",
    },
    metrics: [
      { k: "Tenants", v: "Isolated" },
      { k: "Audit Log", v: "Full" },
      { k: "Security", v: "JWT + RBAC" },
    ],
    preview: ["Organizations", "Global Telemetry", "Security Audit"],
  },
] as const;

export default function HomePage() {
  const { locale } = useI18n();
  const { theme, toggle } = useTheme();
  const [activeRole, setActiveRole] = useState<(typeof ROLES)[number]["id"]>("STUDENT");
  const currentRole = ROLES.find((r) => r.id === activeRole) ?? ROLES[0];
  const loc = locale === "kz" || locale === "en" ? locale : "ru";

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-bg text-ink selection:bg-primary/30">
      <ScrollProgressBar />
      {/* Preserved 3D Earth Scene */}
      <CosmicScrollDynamic />

      {/* Floating Capsule Navigation */}
      <div className="sticky top-3 z-40 mx-auto max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <header className="flex h-14 items-center justify-between gap-1.5 rounded-2xl border border-border/70 bg-bg/75 px-2.5 shadow-soft backdrop-blur-2xl sm:h-16 sm:px-5">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="sm:hidden">
              <EduPulseLogo variant="compact" />
            </span>
            <span className="hidden sm:inline-flex">
              <EduPulseLogo />
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-ink-2 md:flex">
            <a href="#ecosystem" className="transition hover:text-ink">
              {loc === "kz" ? "Экожүйе" : loc === "en" ? "Ecosystem" : "Экосистема"}
            </a>
            <a href="#architecture" className="transition hover:text-ink">
              {loc === "kz" ? "Модульдер" : loc === "en" ? "Architecture" : "Архитектура"}
            </a>
            <a href="#ready" className="transition hover:text-ink">
              {loc === "kz" ? "Іске қосу" : loc === "en" ? "Access" : "Доступ"}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <LocaleSwitcher />
            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-surface/80 text-ink-2 transition hover:border-primary/50 hover:text-ink"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 text-xs font-semibold text-on-primary shadow-glow transition hover:opacity-95 sm:px-4 sm:text-sm"
            >
              <span>{loc === "kz" ? "Кіру" : loc === "en" ? "Sign in" : "Войти"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>
      </div>

      <main className="relative z-10">
        {/* 01 · EDITORIAL CINEMATIC HERO */}
        <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-7xl flex-col justify-between px-4 pb-12 pt-10 sm:px-6 lg:px-8 lg:pb-16 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2.5 rounded-full border border-border/80 bg-surface/85 px-3.5 py-1.5 text-xs font-medium text-ink-2 backdrop-blur-md"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                </span>
                <span>EduPulse · Intelligent Learning Ecosystem</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08 }}
                className="mt-6 font-display text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-6xl lg:text-[4.5rem] lg:leading-[1.02]"
              >
                {loc === "kz" ? (
                  <>
                    Білім беру экожүйесінің <span className="text-ink-2">жаңа архитектурасы</span>
                  </>
                ) : loc === "en" ? (
                  <>
                    The operating system <span className="text-ink-2">for modern education</span>
                  </>
                ) : (
                  <>
                    Операционная система <span className="text-ink-2">современного обучения</span>
                  </>
                )}
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16 }}
                className="mt-6 max-w-xl rounded-2xl bg-bg/45 p-3 -m-3 text-base leading-relaxed text-ink-2 backdrop-blur-[2px] sm:bg-transparent sm:p-0 sm:m-0 sm:text-lg sm:backdrop-blur-none"
              >
                {loc === "kz"
                  ? "Қатысу, XP геймификациясы, білім картасы, портфолио, AI-көмекші және Telegram — бір платформада."
                  : loc === "en"
                  ? "Attendance, XP progression, knowledge maps, student portfolios, AI mentor, and Telegram integration in one unified workspace."
                  : "Посещаемость, система XP и достижений, карта знаний, портфолио учеников, AI-наставник и Telegram-бот в единой платформе."}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.24 }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-on-primary shadow-glow transition hover:opacity-95"
                >
                  <span>{loc === "kz" ? "Демо-режимді ашу" : loc === "en" ? "Open Workspace" : "Открыть платформу"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#ecosystem"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-surface/85 px-5 text-sm font-medium text-ink backdrop-blur-md transition hover:border-primary/50"
                >
                  <span>{loc === "kz" ? "Архитектураны көру" : loc === "en" ? "Explore Architecture" : "Смотреть архитектуру"}</span>
                  <ArrowUpRight className="h-4 w-4 text-ink-2" />
                </a>
              </motion.div>
            </div>

            {/* Right Editorial Callout over 3D Earth */}
            <div className="hidden lg:col-span-5 lg:flex lg:justify-end">
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="w-72 rounded-2xl border border-border/70 bg-surface/75 p-4 backdrop-blur-xl"
              >
                <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-muted">
                  <span>Spatial Telemetry</span>
                  <span className="text-secondary">WebGL</span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-elevated/80 px-3 py-2">
                    <span className="text-ink-2">Workspace Roles</span>
                    <span className="font-mono font-semibold text-ink">05</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-elevated/80 px-3 py-2">
                    <span className="text-ink-2">Localization</span>
                    <span className="font-mono font-semibold text-ink">RU · KZ · EN</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-elevated/80 px-3 py-2">
                    <span className="text-ink-2">Timezone</span>
                    <span className="font-mono font-semibold text-ink">Asia/Almaty</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Bottom Hairline Telemetry Strip */}
          <div className="mt-12 grid grid-cols-2 gap-3 border-t border-border/60 pt-6 sm:grid-cols-4">
            {[
              { k: "01 · Roles", v: "5 Workspace Views" },
              { k: "02 · Languages", v: "RU · KZ · EN" },
              { k: "03 · Intelligence", v: "AI Mentor + Map" },
              { k: "04 · Sync", v: "Telegram + Export" },
            ].map((item) => (
              <div key={item.k} className="rounded-xl border border-border/60 bg-surface/80 px-4 py-3 backdrop-blur-md">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{item.k}</p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">{item.v}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 02 · INTERACTIVE 5-ROLE WORKSPACE SHOWCASE */}
        <section id="ecosystem" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">02 · Ecosystem</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  {loc === "kz" ? "Бес рөл — бір экожүйе" : loc === "en" ? "Five roles, one unified core" : "Пять ролей в едином контуре"}
                </h2>
              </div>
            </div>

            <div className="grid gap-6 rounded-3xl border border-border bg-surface/85 p-4 backdrop-blur-xl sm:p-6 lg:grid-cols-12 lg:p-8">
              {/* Left Vertical Role Rail */}
              <div className="flex flex-row gap-2 overflow-x-auto pb-2 lg:col-span-4 lg:flex-col lg:overflow-visible lg:pb-0">
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const active = activeRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRole(r.id)}
                      className={`flex shrink-0 items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                        active
                          ? "border-primary/50 bg-primary/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-primary)/0.25)]"
                          : "border-transparent bg-elevated/50 text-ink-2 hover:border-border hover:text-ink"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${active ? "text-primary" : "text-muted"}`} />
                        <span>{r.label[loc]}</span>
                      </span>
                      <span className="hidden font-mono text-[10px] text-muted lg:inline">{r.id}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right Simulated Workspace Window */}
              <div className="rounded-2xl border border-border/80 bg-bg-alt/90 p-5 sm:p-7 lg:col-span-8">
                <div className="flex items-center justify-between border-b border-border/70 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
                    <span className="ml-2 font-mono text-xs text-muted">/dashboard · {currentRole.id}</span>
                  </div>
                  <Link href="/login" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                    <span>{loc === "kz" ? "Ашу" : loc === "en" ? "Launch" : "Открыть"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentRole.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className="pt-6"
                  >
                    <h3 className="font-display text-2xl font-semibold text-ink">{currentRole.title[loc]}</h3>
                    <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-2">{currentRole.desc[loc]}</p>

                    <div className="mt-6 grid gap-3 sm:grid-cols-3">
                      {currentRole.metrics.map((m) => (
                        <div key={m.k} className="rounded-xl border border-border/70 bg-surface/80 p-3.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{m.k}</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-ink">{m.v}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      {currentRole.preview.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-elevated/70 px-3 py-1.5 text-xs text-ink-2"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                          <span>{tag}</span>
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 03 · ASYMMETRIC BENTO ARCHITECTURE */}
        <section id="architecture" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <ScrollReveal>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-secondary">03 · Architecture</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {loc === "kz" ? "Нақты оқу процесіне арналған модульдер" : loc === "en" ? "Built for daily academic operations" : "Модули для ежедневной работы"}
            </h2>

            <div className="mt-8 grid gap-4 lg:grid-cols-12">
              {/* Wide Feature 1 */}
              <div className="group rounded-2xl border border-border bg-surface/85 p-6 backdrop-blur-xl transition hover:border-primary/50 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated text-primary">
                    <Compass className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs text-muted">01 · CURRICULUM</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-ink">
                  {loc === "kz" ? "Білім картасы және курстар" : loc === "en" ? "Knowledge Map & Courses" : "Карта знаний и курсы"}
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-2">
                  {loc === "kz"
                    ? "Интерактивті білім картасы, модульдер, сабақтар және тапсырмалар."
                    : loc === "en"
                    ? "Interactive knowledge map, structured modules, lessons, and graded assignments."
                    : "Интерактивная карта знаний, модули, уроки и задания с проверкой и начислением XP."}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {["Module 01 · Basics", "Module 02 · Logic", "Module 03 · Project"].map((m, idx) => (
                    <div key={m} className="rounded-xl border border-border/70 bg-elevated/70 p-3">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${90 - idx * 25}%` }} />
                      </div>
                      <p className="mt-2 truncate font-mono text-[11px] text-ink-2">{m}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Feature 2: AI + Telegram */}
              <div className="group rounded-2xl border border-border bg-surface/85 p-6 backdrop-blur-xl transition hover:border-secondary/50 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated text-secondary">
                    <Bot className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs text-muted">02 · INTELLIGENCE</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-ink">
                  {loc === "kz" ? "AI-көмекші және Telegram" : loc === "en" ? "AI Mentor & Telegram" : "AI-наставник и Telegram"}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  {loc === "kz"
                    ? "Контекстік AI-көмекші және @EdupulseAiBot арқылы жедел хабарламалар."
                    : loc === "en"
                    ? "Context-aware AI assistant and instant notifications via @EdupulseAiBot."
                    : "Контекстный AI-помощник для учеников и преподавателей + уведомления @EdupulseAiBot."}
                </p>
                <div className="mt-5 space-y-2 rounded-xl border border-border/70 bg-bg-alt/80 p-3 font-mono text-xs">
                  <div className="text-muted">&gt; @EdupulseAiBot: Attendance marked (97%)</div>
                  <div className="text-secondary">&gt; AI Mentor: Next recommended module ready</div>
                </div>
              </div>

              {/* 4 Compact Modules */}
              {[
                {
                  icon: ClipboardCheck,
                  title: loc === "kz" ? "Қатысу және кесте" : loc === "en" ? "Attendance & Schedule" : "Посещаемость и расписание",
                  desc:
                    loc === "kz"
                      ? "Қатысуды белгілеу, сабақ кестесі және автоматты XP есептеу."
                      : loc === "en"
                      ? "One-click attendance, live schedules, and automatic XP rewards."
                      : "Отметка за секунды, расписание и автоматический XP.",
                },
                {
                  icon: Trophy,
                  title: loc === "kz" ? "XP және жетістіктер" : loc === "en" ? "XP & Achievements" : "XP, достижения и рейтинг",
                  desc:
                    loc === "kz"
                      ? "Прогресс геймификациясы, жетістіктер және турнирлер."
                      : loc === "en"
                      ? "Progress gamification, badges, and Live Academy."
                      : "Геймификация прогресса, достижения и Live Academy.",
                },
                {
                  icon: FolderKanban,
                  title: loc === "kz" ? "Ашық портфолио" : loc === "en" ? "Public Portfolio" : "Публичное портфолио",
                  desc:
                    loc === "kz"
                      ? "Оқушылардың /p/slug жеке жоба беттері."
                      : loc === "en"
                      ? "Student project showcases at /p/slug with moderation."
                      : "Персональные витрины проектов /p/slug с модерацией.",
                },
                {
                  icon: BarChart3,
                  title: loc === "kz" ? "Аналитика және экспорт" : loc === "en" ? "Analytics & Export" : "Аналитика и Excel",
                  desc:
                    loc === "kz"
                      ? "Есептер және Excel форматында экспорттау."
                      : loc === "en"
                      ? "Cohort reports and one-click Excel exports."
                      : "Отчёты по группам и выгрузка в Excel.",
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="group rounded-2xl border border-border bg-surface/85 p-5 backdrop-blur-xl transition hover:border-primary/50 lg:col-span-3"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-elevated text-primary transition group-hover:scale-105">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 font-display text-base font-semibold text-ink">{f.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </section>

        {/* 04 · FINAL STATEMENT & FOOTER */}
        <section id="ready" className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-border bg-surface/92 p-8 shadow-soft backdrop-blur-2xl lg:flex-row lg:items-center lg:p-10">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">04 · Ready</p>
                <h2 className="mt-2 font-display text-2xl font-semibold sm:text-4xl">
                  {loc === "kz" ? "EduPulse-ке кіруге дайынсыз ба?" : loc === "en" ? "Ready to explore EduPulse?" : "Готовы перейти в рабочее пространство?"}
                </h2>
                <p className="mt-2 max-w-xl text-sm text-ink-2">
                  {loc === "kz"
                    ? "Барлық 5 рөл, нақты дерекқор және AI-көмекші қолжетімді."
                    : loc === "en"
                    ? "All 5 roles, live database, and AI companion are ready."
                    : "Все 5 ролей, реальная база данных, Telegram-бот и AI-помощник готовы к работе."}
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-primary px-7 text-sm font-semibold text-on-primary shadow-glow transition hover:opacity-95"
              >
                <span>{loc === "kz" ? "Кіру" : loc === "en" ? "Sign in" : "Войти в систему"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </ScrollReveal>

          <footer className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-8 text-xs text-muted sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <EduPulseLogo variant="compact" />
              <span>EduPulse · Intelligent Learning Ecosystem</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="hover:text-ink">Login</Link>
              <a href="#ecosystem" className="hover:text-ink">Ecosystem</a>
              <a href="#architecture" className="hover:text-ink">Architecture</a>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
