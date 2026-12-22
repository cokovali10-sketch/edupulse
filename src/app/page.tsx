"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FutureExperiences } from "@/components/home/future-experiences";
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Flame,
  FolderKanban,
  GraduationCap,
  Layers,
  Moon,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trophy,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useI18n, useTheme } from "@/components/providers";
import { EduPulseLogo } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ScrollProgressBar, ScrollReveal } from "@/components/motion";
import { CosmicScrollDynamic } from "@/components/three/cosmic-scroll-dynamic";
import { ProgressRing } from "@/components/ui";
import { isSoundEnabled, playGlassTap, playTransitionChime, setSoundEnabled } from "@/lib/sound";

const ROLE_SHOWCASE = [
  {
    id: "STUDENT",
    label: "Ученик",
    icon: Sparkles,
    title: "Персональная учебная вселенная",
    desc: "Интерактивная карта знаний, трек XP и уровней, турниры Live Academy, портфолио проектов и AI-наставник.",
    highlights: ["Карта знаний по модулям", "Турниры и задачи недели", "Публичное портфолио /p/slug"],
  },
  {
    id: "TEACHER",
    label: "Преподаватель",
    icon: GraduationCap,
    title: "Управление группами без рутины",
    desc: "Массовая отметка посещаемости за секунды, проверка работ с начислением XP и выявление учеников в зоне риска.",
    highlights: ["Быстрый журнал посещаемости", "Проверка заданий и фидбек", "Аналитика успеваемости групп"],
  },
  {
    id: "ADMIN",
    label: "Администратор",
    icon: UserRound,
    title: "Операционный пульт центра",
    desc: "Сводная аналитика по филиалам, расписание с проверкой конфликтов, управление курсами, группами и отчётами.",
    highlights: ["Фильтры по филиалам и датам", "Экспорт отчётов в CSV / XLSX", "Контроль расписания и нагрузки"],
  },
  {
    id: "PARENT",
    label: "Родитель",
    icon: ShieldCheck,
    title: "Прозрачный прогресс ребёнка",
    desc: "Посещаемость, оценки, комментарии преподавателей, ближайшие уроки и уведомления в Telegram.",
    highlights: ["Строгая изоляция по семье", "Динамика XP и посещаемости", "Уведомления в Telegram-боте"],
  },
  {
    id: "SUPER_ADMIN",
    label: "Суперадмин",
    icon: Trophy,
    title: "Глобальный контроль платформы",
    desc: "Управление организациями, настройка матрицы прав RBAC, журнал аудита и сквозная статистика.",
    highlights: ["Мульти-организации (Tenants)", "Гибкая матрица RBAC", "Неизменяемый журнал аудита"],
  },
];

export default function LandingPage() {
  const { theme, toggle } = useTheme();
  const { locale, t } = useI18n();
  const [activeRole, setActiveRole] = useState("STUDENT");
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playTransitionChime();
  }

  const currentRole = ROLE_SHOWCASE.find((r) => r.id === activeRole) ?? ROLE_SHOWCASE[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-bg text-ink">
      <ScrollProgressBar />
      {/* Single Fixed 3D Scroll Journey Canvas */}
      <CosmicScrollDynamic />
      <div className="mesh pointer-events-none fixed inset-0 z-0 opacity-70" />

      {/* Floating Glass Navigation */}
      <header className="glass-nav sticky top-0 z-30 border-b border-border/75">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <EduPulseLogo subtitle="Cosmic Liquid Glass" />
          <nav className="hidden items-center gap-6 text-sm text-ink-2 md:flex">
            <a href="#eduverse" className="transition-colors hover:text-ink">{t("nav_universe")}</a>
            <a href="#roles" className="transition-colors hover:text-ink">{t("nav_roles")}</a>
            <a href="#knowledge" className="transition-colors hover:text-ink">{t("nav_knowledge")}</a>
            <a href="#analytics" className="transition-colors hover:text-ink">{t("nav_analytics")}</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LocaleSwitcher />
            <button
              type="button"
              onClick={toggleSound}
              className="btn-icon border border-border bg-surface/80"
              aria-label={soundOn ? "Выключить звук" : "Включить звук"}
              title={soundOn ? "Звук: Вкл" : "Звук: Выкл"}
            >
              {soundOn ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4 text-muted" />}
            </button>
            <button
              type="button"
              onClick={() => {
                playGlassTap();
                toggle();
              }}
              className="btn-icon border border-border bg-surface/80"
              aria-label="Переключить тему"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4 text-primary" />}
            </button>
            <Link href="/login" onClick={() => playGlassTap()} className="btn-primary btn-sm sm:px-4 sm:py-2 sm:text-sm">
              {t("btn_login")} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* 01. CINEMATIC HERO */}
        <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl flex-col justify-center px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary backdrop-blur-md"
            >
              <Sparkles className="h-3.5 w-3.5" /> {t("hero_badge")}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.06 }}
              className="mt-5 font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-5xl lg:text-[4.1rem]"
            >
              {t("hero_title_1")} <span className="text-shimmer">{t("hero_title_2")}</span> {t("hero_title_3")}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.14 }}
              className="mt-5 max-w-xl text-base leading-relaxed text-ink-2 drop-shadow-[0_2px_12px_rgba(9,9,13,0.85)] sm:text-lg"
            >
              {t("hero_sub")}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link href="/login" onClick={() => playTransitionChime()} className="btn-primary">
                {t("btn_demo")} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#eduverse" onClick={() => playGlassTap()} className="btn-secondary">
                {t("btn_journey")}
              </a>
            </motion.div>
          </div>

          <div className="mt-16 flex items-center justify-center lg:justify-start">
            <a href="#eduverse" className="inline-flex items-center gap-2 text-xs text-muted transition-colors hover:text-ink">
              <span>{t("scroll_hint")}</span>
              <ChevronDown className="h-4 w-4 animate-bounce" />
            </a>
          </div>
        </section>

        {/* 02. THE EDUVERSE */}
        <section id="eduverse" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="surface-crystal rounded-xl2 p-6 sm:p-10">
              <p className="eyebrow text-primary">02 · The Eduverse</p>
              <h2 className="mt-2 font-display text-2xl font-semibold sm:text-4xl">
                {locale === "kz" ? (
                  <>Нақты деректердің <span className="text-metallic">жанды архитектурасы</span></>
                ) : locale === "en" ? (
                  <>Live architecture of <span className="text-metallic">real data</span></>
                ) : (
                  <>Живая архитектура <span className="text-metallic">реальных данных</span></>
                )}
              </h2>
              <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  {
                    k: locale === "kz" ? "5 рөл" : locale === "en" ? "5 Roles" : "5 ролей",
                    v: locale === "kz" ? "Оқшауланған RBAC" : locale === "en" ? "Isolated RBAC" : "Изолированный RBAC",
                  },
                  {
                    k: locale === "kz" ? "67 маршрут" : locale === "en" ? "67 Routes" : "67 маршрутов",
                    v: "Next.js + SQLite WAL",
                  },
                  {
                    k: "Ctrl + K",
                    v: "Command Center",
                  },
                  {
                    k: "@EdupulseAiBot",
                    v: locale === "kz" ? "Telegram-интеграция" : locale === "en" ? "Telegram Bot" : "Telegram-интеграция",
                  },
                ].map((m) => (
                  <div key={m.k} className="surface-solid rounded-2xl p-4">
                    <div className="kpi-num text-xl text-primary sm:text-2xl">{m.k}</div>
                    <div className="mt-1 text-xs text-ink-2">{m.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 03. FIVE ROLES */}
        <section id="roles" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="surface-elevated rounded-xl2 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-5">
                <div>
                  <p className="eyebrow text-primary">03 · Five Roles</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
                    {locale === "kz" ? "Бір ядродағы бес рөл" : locale === "en" ? "Five Roles in One Core" : "Пять ролей в одном ядре"}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_SHOWCASE.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        playGlassTap();
                        setActiveRole(r.id);
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                        activeRole === r.id
                          ? "bg-primary text-on-primary shadow-[0_8px_20px_-8px_rgb(var(--c-primary)/0.65)]"
                          : "bg-bg-alt/80 text-ink-2 hover:text-ink"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-6 grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <h3 className="font-display text-xl font-semibold sm:text-2xl">{currentRole.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{currentRole.desc}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {currentRole.highlights.map((h) => (
                      <span key={h} className="surface-solid rounded-xl px-3 py-1.5 text-xs font-medium text-ink">
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-start justify-center gap-3 rounded-2xl border border-border/70 bg-bg-alt/60 p-5 lg:items-end lg:text-right">
                  <span className="text-xs text-muted">
                    {locale === "kz"
                      ? "1 рет басу арқылы дайын демо-аккаунт"
                      : locale === "en"
                      ? "Ready demo account in 1 click"
                      : "Готовый демо-аккаунт в 1 клик"}
                  </span>
                  <Link href="/login" onClick={() => playGlassTap()} className="btn-primary">
                    Войти как {currentRole.label} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 04. CONNECTED KNOWLEDGE & 05. LEARNING INTELLIGENCE */}
        <section id="knowledge" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <ScrollReveal className="lg:col-span-6" delay={0.05}>
              <div className="surface-crystal h-full rounded-xl2 p-6 sm:p-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Compass className="h-4 w-4" /> 04 · Connected Knowledge
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold">
                  {locale === "kz" ? "Интерактивті білім картасы" : locale === "en" ? "Interactive Knowledge Map" : "Интерактивная карта знаний"}
                </h3>
                <p className="mt-2 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Курстар, модульдер және сабақтар әр тақырыптың мәртебесі айқын бірыңғай меңгеру графына біріктірілген."
                    : locale === "en"
                    ? "Courses, modules, and lessons are connected into a single mastery graph with clear status for every topic."
                    : "Курсы, модули и уроки связаны в единый граф освоения с прозрачным статусом каждой темы."}
                </p>
                <div className="mt-5 space-y-2">
                  {[
                    {
                      n: locale === "kz" ? "1. Python синтаксис негіздері" : locale === "en" ? "1. Python Syntax Basics" : "1. Основы синтаксиса Python",
                      s: locale === "kz" ? "Меңгерілді · +50 XP" : locale === "en" ? "Mastered · +50 XP" : "Освоено · +50 XP",
                      c: "text-success",
                    },
                    {
                      n: locale === "kz" ? "2. Коллекциялар және алгоритмдер" : locale === "en" ? "2. Collections & Algorithms" : "2. Коллекции и алгоритмы",
                      s: locale === "kz" ? "Назарда · +60 XP" : locale === "en" ? "In Focus · +60 XP" : "В фокусе · +60 XP",
                      c: "text-primary",
                    },
                    {
                      n: locale === "kz" ? "3. ООП және қорытынды жоба" : locale === "en" ? "3. OOP & Capstone Project" : "3. ООП и финальный проект",
                      s: locale === "kz" ? "Келесі · +70 XP" : locale === "en" ? "Next · +70 XP" : "Далее · +70 XP",
                      c: "text-muted",
                    },
                  ].map((item) => (
                    <div key={item.n} className="surface-solid flex items-center justify-between rounded-xl px-4 py-3 text-xs">
                      <span className="font-medium text-ink">{item.n}</span>
                      <span className={`font-semibold ${item.c}`}>{item.s}</span>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal className="lg:col-span-6" delay={0.12}>
              <div className="surface-elevated h-full rounded-xl2 p-6 sm:p-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
                  <Target className="h-4 w-4" /> 05 · Learning Intelligence
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold">
                  {locale === "kz" ? "Түсінікті ұсыныстар" : locale === "en" ? "Explainable Recommendations" : "Объяснимые рекомендации"}
                </h3>
                <p className="mt-2 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Нақты бағалар, кешігулер және қатысу бойынша әлсіз тақырыптарды анықтау."
                    : locale === "en"
                    ? "Detecting weak topics from real grades, overdue tasks, and attendance without fabricated metrics."
                    : "Выявление слабых тем по реальным оценкам, просрочкам и посещаемости без выдуманных метрик."}
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="surface-solid rounded-xl p-4">
                    <div className="text-xs font-semibold text-ink">
                      {locale === "kz" ? "Тәуекел аймақтары" : locale === "en" ? "Risk Zones" : "Зоны риска"}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {locale === "kz"
                        ? "Қатысу 75%-дан төмен түскенде автоматты сигнал."
                        : locale === "en"
                        ? "Automatic alert when attendance drops below 75%."
                        : "Автоматический сигнал при падении посещаемости ниже 75%."}
                    </p>
                  </div>
                  <div className="surface-solid rounded-xl p-4">
                    <div className="text-xs font-semibold text-ink">
                      {locale === "kz" ? "Жеке мақсаттар" : locale === "en" ? "Personal Goals" : "Персональные цели"}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {locale === "kz"
                        ? "Прогресс қадамдары бар оқу бағдарлары."
                        : locale === "en"
                        ? "Learning milestones with clear progress steps."
                        : "Учебные ориентиры с понятными шагами прогресса."}
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        <FutureExperiences />

        {/* 06. LIVE ACADEMY & 07. PERSONAL JOURNEY */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <ScrollReveal className="lg:col-span-5">
              <div className="surface-elevated h-full rounded-xl2 p-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold">
                  <Flame className="h-4 w-4" /> 06 · Live Academy
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold">
                  {locale === "kz" ? "Турнирлер мен апта тапсырмалары" : locale === "en" ? "Tournaments & Weekly Quests" : "Турниры и задачи недели"}
                </h3>
                <p className="mt-2 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Әділ XP есептеуі бар маусымдық челлендждер мен апталық тапсырмалар."
                    : locale === "en"
                    ? "Seasonal challenges and weekly quests with fair XP rewards."
                    : "Сезонные челленджи и задания недели с честным начислением XP."}
                </p>
              </div>
            </ScrollReveal>
            <ScrollReveal className="lg:col-span-7" delay={0.1}>
              <div className="surface-elevated h-full rounded-xl2 p-6">
                <p className="eyebrow text-primary">07 · Personal Journey</p>
                <h3 className="mt-2 font-display text-2xl font-semibold">
                  {locale === "kz" ? "Алғашқы сабақтан портфолиоға дейін" : locale === "en" ? "From First Lesson to Portfolio" : "Путь от первого урока до портфолио"}
                </h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[
                    { s: "01", t: locale === "kz" ? "Диагностика және мақсаттар" : locale === "en" ? "Diagnostics & Goals" : "Диагностика и цели" },
                    { s: "02", t: locale === "kz" ? "Ырғақ және қатысу" : locale === "en" ? "Rhythm & Attendance" : "Ритм и посещаемость" },
                    { s: "03", t: locale === "kz" ? "Жобалар және /p/slug" : locale === "en" ? "Projects & /p/slug" : "Проекты и /p/slug" },
                  ].map((st) => (
                    <div key={st.s} className="surface-solid rounded-xl p-3.5">
                      <div className="kpi-num text-lg text-primary">{st.s}</div>
                      <div className="mt-1 text-xs font-medium text-ink">{st.t}</div>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 08. PERFORMANCE ANALYTICS & 09. AI COMPANION */}
        <section id="analytics" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <ScrollReveal className="lg:col-span-7">
              <div className="surface-elevated flex h-full flex-col justify-between rounded-xl2 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                      <BarChart3 className="h-4 w-4" /> 08 · Performance Analytics
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-semibold">
                      {locale === "kz" ? "Жанды аналитика және экспорт" : locale === "en" ? "Live Analytics & Export" : "Живая аналитика и экспорт"}
                    </h3>
                  </div>
                  <div className="flex items-center gap-4">
                    <ProgressRing value={96} size={66} stroke={6} sub={locale === "kz" ? "қатысу" : locale === "en" ? "attend." : "посещ."} />
                    <ProgressRing value={68} size={66} stroke={6} sub={locale === "kz" ? "деңгей" : locale === "en" ? "level" : "уровень"} />
                  </div>
                </div>
                <p className="mt-4 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Белсенділік карталары, XP динамикасы, кезеңдерді салыстыру және CSV / XLSX форматында есептерді жүктеу."
                    : locale === "en"
                    ? "Activity heatmaps, XP dynamics, period comparisons, and instant CSV / XLSX report exports."
                    : "Тепловые карты активности, динамика XP, сравнение периодов и мгновенная выгрузка отчётов в CSV / XLSX."}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal className="lg:col-span-5" delay={0.1}>
              <div className="surface-crystal h-full rounded-xl2 p-6 sm:p-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
                  <Bot className="h-4 w-4" /> 09 · AI Learning Companion
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold">
                  {locale === "kz" ? "RBAC бар AI-көмекші" : locale === "en" ? "AI Companion with RBAC" : "AI-помощник с RBAC"}
                </h3>
                <p className="mt-2 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Пайдаланушы құқықтары шеңберінде кесте, үлгерім және тәуекел топтары бойынша жауап береді."
                    : locale === "en"
                    ? "Answers on schedule, performance, and risk groups strictly within user permissions."
                    : "Отвечает по расписанию, успеваемости и группам риска строго в рамках прав пользователя."}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 10. SMART SCHEDULE & 11. PORTFOLIO & 12. ECOSYSTEM & 13. FUTURE */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: CalendarDays,
                tag: "10 · Smart Schedule",
                title: locale === "kz" ? "Күнтізбе және сәйкестіктер" : locale === "en" ? "Calendar & Conflicts" : "Календарь и конфликты",
                text: locale === "kz" ? "Күн, апта, ай және қиылысуларды бақылау." : locale === "en" ? "Day, week, month, and overlap control." : "День, неделя, месяц и контроль пересечений.",
              },
              {
                icon: FolderKanban,
                tag: "11 · Portfolio",
                title: locale === "kz" ? "Жобалар және марапаттар" : locale === "en" ? "Projects & Awards" : "Проекты и награды",
                text: locale === "kz" ? "Модерация және оқушылардың құпиялылығын қорғау." : locale === "en" ? "Moderation and student privacy protection." : "Модерация и защита приватности учеников.",
              },
              {
                icon: Send,
                tag: "12 · Ecosystem",
                title: locale === "kz" ? "@EdupulseAiBot боты" : locale === "en" ? "@EdupulseAiBot Bot" : "Бот @EdupulseAiBot",
                text: locale === "kz" ? "Хабарламалар мен командалар тікелей Telegram-да." : locale === "en" ? "Notifications and commands right in Telegram." : "Уведомления и команды прямо в Telegram.",
              },
              {
                icon: Layers,
                tag: "13 · Future",
                title: locale === "kz" ? "Бірыңғай ядро" : locale === "en" ? "Unified Core" : "Единое ядро",
                text: locale === "kz" ? "Барлық модульдердің толық үйлесімділігі." : locale === "en" ? "Full consistency across all modules." : "Полная согласованность всех модулей.",
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <ScrollReveal key={card.tag} delay={i * 0.06}>
                  <div className="surface-solid h-full rounded-2xl p-5">
                    <Icon className="h-5 w-5 text-primary" />
                    <div className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{card.tag}</div>
                    <h3 className="mt-1 font-display text-base font-semibold text-ink">{card.title}</h3>
                    <p className="mt-1.5 text-xs text-ink-2">{card.text}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </section>

        {/* 14. FINAL COSMIC CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col items-center justify-between gap-6 rounded-xl2 border border-border bg-surface/90 p-8 text-center shadow-soft backdrop-blur-xl lg:flex-row lg:text-left">
              <div>
                <p className="eyebrow text-primary">14 · Final Cosmic CTA</p>
                <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
                  {locale === "kz" ? "EduPulse 16.0-ге кіруге дайынсыз ба?" : locale === "en" ? "Ready to enter EduPulse 16.0?" : "Готовы войти в EduPulse 16.0?"}
                </h2>
                <p className="mt-2 text-sm text-ink-2">
                  {locale === "kz"
                    ? "Барлық 5 рөл, нақты дерекқор, @EdupulseAiBot Telegram-боты және AI-көмекші бірден қолжетімді."
                    : locale === "en"
                    ? "All 5 roles, live database, @EdupulseAiBot Telegram bot, and AI companion are ready immediately."
                    : "Все 5 ролей, реальная база данных, Telegram-бот @EdupulseAiBot и AI-помощник доступны сразу."}
                </p>
              </div>
              <Link href="/login" onClick={() => playTransitionChime()} className="btn-primary shrink-0">
                {t("btn_demo")} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </ScrollReveal>
        </section>
      </main>
    </div>
  );
}
