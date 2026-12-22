"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  CalendarDays,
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
      ru: "Карта знаний, XP и уровни, турниры Live Academy, публичное портфолио и AI-наставник.",
      kz: "Білім картасы, XP және деңгейлер, Live Academy турнирлері, портфолио және AI-көмекші.",
      en: "Knowledge map, XP & levels, Live Academy tournaments, public portfolio, and AI mentor.",
    },
    metrics: [
      { k: "XP & Levels", v: "Real-time" },
      { k: "Portfolio", v: "/p/slug" },
      { k: "AI Tutor", v: "24/7" },
    ],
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
      { k: "Reports", v: "Weekly" },
    ],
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

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <EduPulseLogo />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <LocaleSwitcher />
            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-surface/80 text-ink-2 transition hover:border-primary/50 hover:text-ink"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-medium text-on-primary transition hover:opacity-90 sm:px-4 sm:text-sm"
            >
              <span>{loc === "kz" ? "Кіру" : loc === "en" ? "Sign in" : "Войти"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* 01 · ASYMMETRIC EDITORIAL HERO */}
        <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl flex-col justify-between px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/85 px-3.5 py-1.5 text-xs font-medium text-ink-2 backdrop-blur-md"
            >
              <span className="h-2 w-2 rounded-full bg-success" />
              <span>EduPulse · Intelligent Learning Ecosystem</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="mt-6 font-display text-4xl font-semibold tracking-tight text-ink sm:text-6xl lg:text-[4.25rem] lg:leading-[1.03]"
            >
              {loc === "kz"
                ? "Білім беру экожүйесінің жаңа архитектурасы"
                : loc === "en"
                ? "The operating system for modern education"
                : "Интеллектуальная операционная система образования"}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg"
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
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-on-primary shadow-glow transition hover:opacity-95"
              >
                <span>{loc === "kz" ? "Демо-режимді ашу" : loc === "en" ? "Open Workspace" : "Открыть платформу"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#ecosystem"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface/80 px-5 text-sm font-medium text-ink backdrop-blur-md transition hover:border-primary/50"
              >
                <span>{loc === "kz" ? "Мүмкіндіктер" : loc === "en" ? "Explore Architecture" : "Архитектура"}</span>
              </a>
            </motion.div>
          </div>

          {/* Bottom Telemetry Strip */}
          <div className="mt-16 grid grid-cols-2 gap-3 border-t border-border/60 pt-6 sm:grid-cols-4">
            {[
              { k: "01 · Roles", v: "5 Workspace Views" },
              { k: "02 · Languages", v: "RU · KZ · EN" },
              { k: "03 · Intelligence", v: "AI Mentor + Map" },
              { k: "04 · Sync", v: "Telegram + Export" },
            ].map((item) => (
              <div key={item.k} className="rounded-xl border border-border/60 bg-surface/75 px-4 py-3 backdrop-blur-md">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{item.k}</p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">{item.v}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 02 · FIVE ROLES ARCHITECTURE */}
        <section id="ecosystem" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">02 · Ecosystem</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  {loc === "kz" ? "Бес рөл — бір экожүйе" : loc === "en" ? "Five roles, one unified core" : "Пять ролей в едином контуре"}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-border/80 bg-surface/80 p-1.5 backdrop-blur-md">
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const active = activeRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRole(r.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        active ? "bg-primary text-on-primary" : "text-ink-2 hover:text-ink"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{r.label[loc]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-6 rounded-2xl border border-border bg-surface/85 p-6 backdrop-blur-xl lg:grid-cols-12 lg:p-8">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-xs text-primary">
                  {currentRole.id}
                </span>
                <h3 className="mt-4 font-display text-2xl font-semibold text-ink">{currentRole.title[loc]}</h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-2">{currentRole.desc[loc]}</p>
                <div className="mt-6">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <span>{loc === "kz" ? "Кабинетке өту" : loc === "en" ? "Launch role workspace" : "Перейти в кабинет"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
                {currentRole.metrics.map((m) => (
                  <div key={m.k} className="flex items-center justify-between rounded-xl border border-border/80 bg-elevated/80 px-4 py-3">
                    <span className="text-xs font-medium text-muted">{m.k}</span>
                    <span className="font-mono text-xs font-semibold text-ink">{m.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 03 · PLATFORM CAPABILITIES BENTO */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <ScrollReveal>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary">03 · Capabilities</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {loc === "kz" ? "Нақты оқу процесіне арналған модульдер" : loc === "en" ? "Built for daily academic operations" : "Модули для ежедневной работы"}
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: ClipboardCheck,
                  title: loc === "kz" ? "Қатысу және кесте" : loc === "en" ? "Attendance & Schedule" : "Посещаемость и расписание",
                  desc:
                    loc === "kz"
                      ? "Қатысуды белгілеу, сабақ кестесі және автоматты XP есептеу."
                      : loc === "en"
                      ? "One-click attendance, live schedules, and automatic XP rewards."
                      : "Посещаемость, расписание и автоматическое начисление XP за присутствие.",
                },
                {
                  icon: Compass,
                  title: loc === "kz" ? "Білім картасы және курстар" : loc === "en" ? "Knowledge Map & Courses" : "Карта знаний и курсы",
                  desc:
                    loc === "kz"
                      ? "Интерактивті білім картасы, модульдер, сабақтар және тапсырмалар."
                      : loc === "en"
                      ? "Interactive knowledge map, structured modules, lessons, and graded assignments."
                      : "Интерактивная карта знаний, модули, уроки и задания с проверкой.",
                },
                {
                  icon: Trophy,
                  title: loc === "kz" ? "XP, жетістіктер және Academy" : loc === "en" ? "XP, Achievements & Academy" : "XP, достижения и Academy",
                  desc:
                    loc === "kz"
                      ? "Прогресс геймификациясы, жетістіктер, рейтинг және турнирлер."
                      : loc === "en"
                      ? "Progress gamification, badges, leaderboards, and Live Academy tournaments."
                      : "Геймификация прогресса, достижения, лидерборд и турниры.",
                },
                {
                  icon: FolderKanban,
                  title: loc === "kz" ? "Ашық портфолио" : loc === "en" ? "Public Portfolio" : "Публичное портфолио",
                  desc:
                    loc === "kz"
                      ? "Модерациясы бар оқушылардың /p/slug жеке жоба беттері."
                      : loc === "en"
                      ? "Student project showcases at /p/slug with built-in moderation."
                      : "Персональные страницы проектов учеников /p/slug с модерацией.",
                },
                {
                  icon: Bot,
                  title: loc === "kz" ? "AI-көмекші" : loc === "en" ? "AI Mentor" : "AI-наставник",
                  desc:
                    loc === "kz"
                      ? "Оқушылар мен оқытушыларға арналған контекстік AI-көмекші."
                      : loc === "en"
                      ? "Context-aware AI assistant tailored for students and instructors."
                      : "Контекстный AI-помощник для учеников и преподавателей.",
                },
                {
                  icon: BarChart3,
                  title: loc === "kz" ? "Аналитика және Telegram" : loc === "en" ? "Analytics & Telegram" : "Аналитика и Telegram",
                  desc:
                    loc === "kz"
                      ? "Есептер, Excel экспорты және @EdupulseAiBot арқылы хабарламалар."
                      : loc === "en"
                      ? "Cohort reports, Excel exports, and instant notifications via @EdupulseAiBot."
                      : "Отчёты, экспорт в Excel и уведомления через @EdupulseAiBot.",
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="group rounded-2xl border border-border bg-surface/85 p-6 backdrop-blur-xl transition hover:border-primary/50"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated text-primary transition group-hover:scale-105">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-ink">{f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </section>

        {/* 04 · FINAL CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-24 pt-12 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-surface/92 p-8 shadow-soft backdrop-blur-xl lg:flex-row lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">04 · Ready</p>
                <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
                  {loc === "kz" ? "EduPulse-ке кіруге дайынсыз ба?" : loc === "en" ? "Ready to explore EduPulse?" : "Готовы перейти в рабочее пространство?"}
                </h2>
                <p className="mt-2 text-sm text-ink-2">
                  {loc === "kz"
                    ? "Барлық 5 рөл, нақты дерекқор және AI-көмекші қолжетімді."
                    : loc === "en"
                    ? "All 5 roles, live database, and AI companion are ready."
                    : "Все 5 ролей, реальная база данных, Telegram-бот и AI-помощник готовы к работе."}
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-on-primary transition hover:opacity-90"
              >
                <span>{loc === "kz" ? "Кіру" : loc === "en" ? "Sign in" : "Войти в систему"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </ScrollReveal>
        </section>
      </main>
    </div>
  );
}
