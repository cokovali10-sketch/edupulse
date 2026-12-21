"use client";

import React, { useState } from "react";
import { Brain, Cpu, Layers, Sparkles, Users, BookOpen, BarChart3 } from "lucide-react";
import { useI18n } from "@/components/providers";
import { playGlassTap } from "@/lib/sound";

const NODES = [
  {
    id: "users",
    icon: Users,
    label: { ru: "Пользователи и роли", kz: "Пайдаланушылар және рөлдер", en: "Users & Roles" },
    detail: {
      ru: "5 изолированных ролей (Суперадмин, Админ, Преподаватель, Ученик, Родитель) с серверным RBAC.",
      kz: "Серверлік RBAC бар 5 оқшауланған рөл (Суперадмин, Әкімші, Оқытушы, Оқушы, Ата-ана).",
      en: "5 isolated roles (Super Admin, Admin, Teacher, Student, Parent) with server-side RBAC.",
    },
  },
  {
    id: "courses",
    icon: BookOpen,
    label: { ru: "Курсы и табель", kz: "Курстар және табель", en: "Courses & Attendance" },
    detail: {
      ru: "Модули, уроки, расписание и табель-матрица посещаемости (П / О / Н / У) с начислением XP.",
      kz: "Модульдер, сабақтар, кесте және XP есептелетін қатысу табель-матрицасы.",
      en: "Modules, lessons, schedules, and matrix attendance tracking with automated XP.",
    },
  },
  {
    id: "analytics",
    icon: BarChart3,
    label: { ru: "Аналитика 2.0", kz: "Аналитика 2.0", en: "Analytics 2.0" },
    detail: {
      ru: "Динамика групп, зоны риска при посещаемости < 75% и экспорт отчётов в CSV / XLSX.",
      kz: "Топтар динамикасы, қатысу < 75% кезіндегі тәуекел аймақтары және CSV / XLSX экспорт.",
      en: "Group dynamics, risk detection below 75% attendance, and CSV / XLSX export.",
    },
  },
  {
    id: "ai",
    icon: Brain,
    label: { ru: "AI Neural Core", kz: "AI Neural Core", en: "AI Neural Core" },
    detail: {
      ru: "Контекстный AI-помощник для учеников и преподавателей с учётом роли и языка (RU/KZ/EN).",
      kz: "Рөл мен тілді (RU/KZ/EN) ескеретін оқушылар мен оқытушыларға арналған AI-көмекші.",
      en: "Role-aware AI companion for students and teachers in RU, KZ, and EN.",
    },
  },
];

const AI_SCENARIOS = [
  {
    id: "risk",
    title: { ru: "Анализ группы", kz: "Топты талдау", en: "Group Insights" },
    query: {
      ru: "Кто из 4 группы пропустил более 2 занятий в декабре?",
      kz: "Желтоқсанда 4-топта кім 2-ден көп сабақ жіберді?",
      en: "Who in Group 4 missed more than 2 classes in December?",
    },
    result: {
      ru: "Контекст: Табель 4 группы (10 учеников). Рекомендация: отправить напоминание родителям через Telegram-бот и назначить доп. практику.",
      kz: "Контекст: 4-топ табелі (10 оқушы). Ұсыныс: Telegram-бот арқылы ата-аналарға хабарлама жіберу.",
      en: "Context: Group 4 timesheet (10 students). Recommendation: notify parents via Telegram bot and assign practice.",
    },
  },
  {
    id: "plan",
    title: { ru: "План урока", kz: "Сабақ жоспары", en: "Lesson Plan" },
    query: {
      ru: "Составь практику на 90 минут по циклам Python для 1 группы.",
      kz: "1-топқа Python циклдері бойынша 90 минуттық практика құрастыр.",
      en: "Create a 90-minute Python loops practice for Group 1.",
    },
    result: {
      ru: "Сгенерировано: 15 мин разбор, 45 мин 3 задачи (уровни Easy/Medium), 30 мин мини-проект + +25 XP за выполнение.",
      kz: "Құрастырылды: 15 мин талдау, 45 мин 3 тапсырма, 30 мин шағын жоба + орындағаны үшін +25 XP.",
      en: "Generated: 15m review, 45m 3 coding tasks, 30m mini-project + +25 XP reward.",
    },
  },
];

export function FutureExperiences() {
  const { locale } = useI18n();
  const [activeNode, setActiveNode] = useState(NODES[0].id);
  const [activeAi, setActiveAi] = useState(AI_SCENARIOS[0].id);

  const node = NODES.find((n) => n.id === activeNode) ?? NODES[0];
  const ai = AI_SCENARIOS.find((a) => a.id === activeAi) ?? AI_SCENARIOS[0];

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* EXPERIENCE 01 — EDUVERSE CONTROL */}
        <div className="surface-crystal rounded-xl2 p-6 sm:p-8 lg:col-span-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Layers className="h-4 w-4" /> Experience 01 · Eduverse Control
          </div>
          <h3 className="mt-3 font-display text-2xl font-semibold">
            {locale === "kz" ? "Платформаның интерактивті картасы" : locale === "en" ? "Interactive Platform Map" : "Интерактивная карта платформы"}
          </h3>
          <div className="mt-4 flex flex-wrap gap-2">
            {NODES.map((n) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    playGlassTap();
                    setActiveNode(n.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    activeNode === n.id ? "bg-primary text-on-primary" : "surface-solid text-ink-2 hover:text-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {n.label[locale]}
                </button>
              );
            })}
          </div>
          <div className="surface-solid mt-4 rounded-xl p-4 text-sm text-ink-2">{node.detail[locale]}</div>
        </div>

        {/* EXPERIENCE 03 — AI COMMAND EXPERIENCE */}
        <div className="surface-elevated rounded-xl2 p-6 sm:p-8 lg:col-span-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
            <Cpu className="h-4 w-4" /> Experience 03 · AI Command Center
          </div>
          <h3 className="mt-3 font-display text-2xl font-semibold">
            {locale === "kz" ? "AI-көмекші сценарийлері" : locale === "en" ? "AI Assistant Scenarios" : "Сценарии AI-помощника"}
          </h3>
          <div className="mt-4 flex flex-wrap gap-2">
            {AI_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playGlassTap();
                  setActiveAi(s.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                  activeAi === s.id ? "bg-secondary text-on-primary" : "surface-solid text-ink-2 hover:text-ink"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {s.title[locale]}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            <div className="surface-solid rounded-xl px-4 py-3 text-xs text-ink">
              <span className="font-semibold text-primary">Query: </span>
              {ai.query[locale]}
            </div>
            <div className="surface-solid rounded-xl px-4 py-3 text-xs text-ink-2">
              <span className="font-semibold text-secondary">AI Core: </span>
              {ai.result[locale]}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
