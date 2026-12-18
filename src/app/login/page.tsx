"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, GraduationCap, Lock, Mail, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { Button, Field } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { email: "super@edupulse.demo", label: "Суперадминистратор", desc: "Все центры, роли, аудит", icon: ShieldCheck, color: "#7867FF" },
  { email: "admin@edupulse.demo", label: "Администратор", desc: "Ученики, группы, расписание, отчёты", icon: UserRound, color: "#36C8E8" },
  { email: "teacher@edupulse.demo", label: "Преподаватель", desc: "Свои группы, журнал, задания", icon: GraduationCap, color: "#A78BFA" },
  { email: "student@edupulse.demo", label: "Ученик", desc: "XP, достижения, портфолио, задания", icon: Sparkles, color: "#35C98A" },
  { email: "parent@edupulse.demo", label: "Родитель", desc: "Посещаемость, прогресс и оценки ребёнка", icon: UserRound, color: "#F5B942" },
];

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function doLogin(em: string, pw: string) {
    setError(null);
    setLoading(em);
    try {
      await api.post("/api/auth/login", { email: em, password: pw });
      router.replace(next.startsWith("/") ? next : "/dashboard");
      router.refresh();
    } catch (e) {
      setError(errMsg(e));
      setLoading(null);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <div className="mesh pointer-events-none absolute inset-0 opacity-80" />
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> На главную
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-white shadow-glow">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">EduPulse</span>
          </div>
        </div>

        <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="hidden lg:block">
            <p className="eyebrow mb-4">Единая образовательная экосистема</p>
            <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight">
              Учёба, которая <span className="text-gradient">мотивирует</span> каждый день
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
              Посещаемость, задания, XP и уровни, достижения, портфолио, отчёты, Telegram-бот и AI-помощник — в одном защищённом кабинете для администраторов, преподавателей, учеников и родителей.
            </p>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              {[
                { v: "5", l: "ролей с RBAC" },
                { v: "9", l: "AI-инструментов" },
                { v: "100%", l: "аудит действий" },
              ].map((s) => (
                <div key={s.l} className="card px-4 py-4">
                  <p className="font-display text-2xl font-bold text-gradient">{s.v}</p>
                  <p className="mt-1 text-xs text-muted">{s.l}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/[0.07] p-4 text-sm text-muted">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <p>
                Безопасность по умолчанию: HttpOnly-cookie сессии, проверка прав на каждом API-запросе, изоляция данных между центрами, приватные портфолио и журнал аудита.
              </p>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }} className="card glass-strong w-full p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold tracking-tight">Вход в кабинет</h2>
              <p className="mt-1.5 text-sm text-muted">Введите свои данные или выберите демо-аккаунт ниже.</p>
            </div>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void doLogin(email, password);
              }}
            >
              <Field label="Email">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    className="input pl-10"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </Field>
              <Field label="Пароль">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    className="input pl-10 pr-11"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted transition-colors hover:text-ink"
                    aria-label={show ? "Скрыть пароль" : "Показать пароль"}
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {error && (
                <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger" role="alert">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" loading={loading !== null && loading === email} icon={<ArrowRight className="h-4 w-4" />}>
                Войти
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-muted">
              <span className="h-px flex-1 bg-line/15" /> демо-доступ <span className="h-px flex-1 bg-line/15" />
            </div>

            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.email}
                    type="button"
                    disabled={loading !== null}
                    onClick={() => {
                      setEmail(a.email);
                      setPassword("Demo1234!");
                      void doLogin(a.email, "Demo1234!");
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl border border-line/15 bg-ink/[0.025] px-3.5 py-2.5 text-left transition-all hover:border-primary/40 hover:bg-primary/[0.07] disabled:opacity-60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${a.color}22`, color: a.color }}>
                      {loading === a.email ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{a.label}</span>
                      <span className="block truncate text-xs text-muted">
                        {a.email} · {a.desc}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-center text-[11px] text-muted">
              Пароль всех демо-аккаунтов: <span className="kbd">Demo1234!</span> · Данные вымышленные и помечены как демо.
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
