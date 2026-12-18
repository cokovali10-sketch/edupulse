"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  GraduationCap,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { useTheme, useToast } from "@/components/providers";
import { Moon, Sun } from "lucide-react";

const FEATURES = [
  {
    icon: ClipboardCheck,
    color: "#35C98A",
    title: "Журнал посещаемости",
    text: "Отметки PRESENT / LATE / ABSENT / EXCUSED, синхронизация XP, уведомления родителям о пропусках и исправления только с аудитом.",
  },
  {
    icon: Trophy,
    color: "#F5B942",
    title: "XP, уровни и достижения",
    text: "Прозрачный append-only реестр XP: никакого двойного начисления, отмена только компенсирующей записью, 10 уровней и награды.",
  },
  {
    icon: FolderKanban,
    color: "#36C8E8",
    title: "Портфолио с модерацией",
    text: "Приватно по умолчанию. Публикация — только после проверки, у каждого проекта своя видимость, а на публичной странице нет данных несовершеннолетних.",
  },
  {
    icon: Bot,
    color: "#A78BFA",
    title: "AI-помощник с правами доступа",
    text: "9 инструментов на данных платформы, никакого сырого SQL. Каждый запрос проверяется по роли и центру пользователя. Работает и без внешнего ключа.",
  },
  {
    icon: Send,
    color: "#7867FF",
    title: "Telegram-бот и уведомления",
    text: "Привязка по одноразовому коду, напоминания о занятиях, отсутствия, достижения и ответы помощника прямо в Telegram.",
  },
  {
    icon: BarChart3,
    color: "#F87171",
    title: "Отчёты и экспорт",
    text: "Посещаемость, ученики, XP, преподаватели и группы. Экспорт в CSV и XLSX, печатная PDF-версия, ограничение данных для преподавателей.",
  },
];

const ROLES = [
  { icon: ShieldCheck, title: "Администратор", text: "Центр под контролем: ученики, преподаватели, группы, курсы, расписание, роли, отчёты и журнал аудита.", tone: "from-primary/25 to-primary/5" },
  { icon: GraduationCap, title: "Преподаватель", text: "Только свои группы: журнал за минуту, задания и проверка решений, начисление XP, аналитика по ученикам.", tone: "from-secondary/25 to-secondary/5" },
  { icon: Sparkles, title: "Ученик", text: "Личный прогресс, расписание, задания, достижения, рейтинг, портфолио проектов и AI-наставник 24/7.", tone: "from-success/25 to-success/5" },
  { icon: Users, title: "Родитель", text: "Прозрачная картина по каждому ребёнку: посещаемость, оценки, обратная связь, достижения и уведомления.", tone: "from-warning/25 to-warning/5" },
];

export default function LandingPage() {
  const { theme, toggle } = useTheme();
  const { toast } = useToast();

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <div className="mesh pointer-events-none absolute inset-x-0 top-0 h-[900px] opacity-90" />
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[900px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      {/* Header */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="EduPulse — на главную">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-white shadow-glow">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">EduPulse</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
          <a href="#features" className="transition-colors hover:text-ink">Возможности</a>
          <a href="#roles" className="transition-colors hover:text-ink">Роли</a>
          <a href="#how" className="transition-colors hover:text-ink">Как это работает</a>
        </nav>
        <div className="flex items-center gap-2">
          <button className="btn-icon" onClick={toggle} aria-label="Переключить тему">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link href="/login" className="btn-primary btn-sm sm:px-4 sm:py-2.5">
            Войти <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-medium text-accent">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Образовательная экосистема нового поколения
            </div>
            <h1 className="mt-6 font-display text-[2.6rem] font-extrabold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.2rem]">
              Центр, где учёба <span className="text-gradient">превращается в игру</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              EduPulse объединяет администраторов, преподавателей, учеников и родителей. Посещаемость, задания, XP и достижения, портфолио, расписание, отчёты, Telegram и AI-помощник — в одной защищённой платформе.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/login" className="btn-primary px-6 py-3 text-base">
                Открыть демо-кабинет <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="btn-secondary px-6 py-3 text-base">
                Узнать возможности
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
              {["5 ролей и RBAC", "Приватность по умолчанию", "Журнал аудита", "Работает без внешних ключей"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-success" /> {t}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Product mock */}
          <motion.div initial={{ opacity: 0, y: 26, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.7, delay: 0.15 }} className="relative">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-tr from-primary/25 via-secondary/10 to-accent/20 blur-3xl" aria-hidden />
            <div className="glass-strong relative rounded-3xl p-5 shadow-soft sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted">Добрый день, Алексей 👋</p>
                  <p className="mt-0.5 font-display text-lg font-bold">Мой прогресс</p>
                </div>
                <span className="badge bg-primary/20 text-accent">
                  <Star className="h-3 w-3" /> Уровень 6 · Эксперт
                </span>
              </div>
              <div className="mt-5 rounded-2xl border border-line/15 bg-ink/[0.03] p-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-muted">Опыт до следующего уровня</p>
                    <p className="mt-1 font-display text-2xl font-bold">1 240 <span className="text-sm font-medium text-muted">/ 1 400 XP</span></p>
                  </div>
                  <TrendingUp className="h-5 w-5 text-success" />
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-line/15">
                  <motion.div initial={{ width: 0 }} animate={{ width: "88%" }} transition={{ duration: 1.2, delay: 0.5 }} className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-secondary" />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  { icon: ClipboardCheck, label: "Посещаемость", value: "94%", color: "text-success" },
                  { icon: Award, label: "Достижений", value: "7", color: "text-warning" },
                  { icon: BookOpen, label: "Модулей", value: "8/10", color: "text-secondary" },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3">
                    <s.icon className={`h-4 w-4 ${s.color}`} />
                    <p className="mt-2 font-display text-lg font-bold">{s.value}</p>
                    <p className="text-[11px] text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2.5">
                {[
                  { icon: CalendarDays, title: "Python-разработка · Python-101", time: "Сегодня, 16:00", badge: "Каб. 204", color: "#7867FF" },
                  { icon: ClipboardCheck, title: "Задание «Телеграм-бот» проверено", time: "+20 XP · Оценка 95/100", badge: "Новое", color: "#35C98A" },
                  { icon: Trophy, title: "Достижение «Серия 5 занятий»", time: "+25 XP", badge: "Награда", color: "#F5B942" },
                ].map((r) => (
                  <div key={r.title} className="flex items-center gap-3 rounded-2xl border border-line/12 bg-ink/[0.025] px-3 py-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${r.color}22`, color: r.color }}>
                      <r.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.title}</p>
                      <p className="truncate text-xs text-muted">{r.time}</p>
                    </div>
                    <span className="badge bg-line/15 text-muted">{r.badge}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="card grid grid-cols-2 gap-6 px-6 py-7 sm:grid-cols-4 sm:px-10">
          {[
            { v: "5 ролей", l: "с разграничением прав на каждом запросе" },
            { v: "9 инструментов", l: "AI-помощника на реальных данных" },
            { v: "4 статуса", l: "посещаемости с уведомлениями родителям" },
            { v: "CSV · XLSX · PDF", l: "экспорт и печать отчётов" },
          ].map((s) => (
            <div key={s.v}>
              <p className="font-display text-2xl font-bold tracking-tight text-gradient sm:text-3xl">{s.v}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">{s.l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow mb-3">Возможности</p>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Всё необходимое для современного центра</h2>
          <p className="mt-4 text-muted">Не набор разрозненных функций, а связная система: каждое действие порождает XP, уведомление, запись в аудите и обновление аналитики.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: i * 0.05 }}
              className="card card-hover card-pad"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: `${f.color}1f`, color: f.color }}>
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="eyebrow mb-3">Роли</p>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Один центр — четыре взгляда</h2>
          <p className="mt-4 text-muted">Каждая роль видит только своё: преподаватель — свои группы, ученик — свой прогресс, родитель — только своих детей.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map((r) => (
            <div key={r.title} className={`card card-pad relative overflow-hidden bg-gradient-to-br ${r.tone}`}>
              <r.icon className="h-7 w-7 text-ink" />
              <h3 className="mt-4 font-display text-lg font-semibold">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{r.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How */}
      <section id="how" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-8">
        <div className="card glass-strong overflow-hidden p-6 sm:p-10 lg:p-12">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="eyebrow mb-3">Как это работает</p>
              <h2 className="font-display text-3xl font-bold tracking-tight">От отметки в журнале до мотивации</h2>
              <p className="mt-4 text-muted">Преподаватель открывает занятие и отмечает учеников. Система сама начисляет XP, проверяет достижения, уведомляет родителей о пропусках и обновляет рейтинг.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Журнал", "XP-реестр", "Достижения", "Уведомления", "Аналитика"].map((t, i) => (
                  <span key={t} className="inline-flex items-center gap-2 rounded-full border border-line/15 bg-ink/[0.03] px-3 py-1.5 text-xs">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-accent">{i + 1}</span>
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              {[
                { icon: Bell, title: "Родитель узнаёт о пропуске сразу", text: "Уведомление в кабинете и в Telegram с датой, группой и именем ученика." },
                { icon: Lock, title: "Исправления — только с аудитом", text: "После завершения занятия отметку меняет лишь сотрудник с правом attendance.correct; каждое изменение попадает в журнал." },
                { icon: MessageSquare, title: "AI-помощник отвечает по данным", text: "«Какая посещаемость у Ивана?» — помощник вызывает разрешённые инструменты и не показывает чужие данные." },
              ].map((x) => (
                <div key={x.title} className="flex gap-4 rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent">
                    <x.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-medium">{x.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{x.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mesh relative overflow-hidden rounded-3xl border border-primary/25 px-6 py-12 text-center sm:px-12 sm:py-16">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">Готовы увидеть EduPulse в деле?</h2>
          <p className="mx-auto mt-4 max-w-xl text-muted">Войдите в демо-кабинет под любой ролью — все данные уже наполнены, а пароль одинаковый для всех аккаунтов.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="btn-primary px-7 py-3 text-base">
              Войти в демо <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              className="btn-secondary px-6 py-3 text-base"
              onClick={() => {
                void navigator.clipboard?.writeText("Demo1234!").then(
                  () => toast("Пароль Demo1234! скопирован", "success"),
                  () => toast("Пароль демо-аккаунтов: Demo1234!", "info"),
                );
              }}
            >
              Скопировать пароль <span className="kbd">Demo1234!</span>
            </button>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-line/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-semibold text-ink">EduPulse</span>
            <span className="text-xs">© {new Date().getFullYear()} · Демо-платформа</span>
          </div>
          <div className="flex items-center gap-5 text-xs">
            <Link href="/login" className="transition-colors hover:text-ink">Вход</Link>
            <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Данные защищены</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
