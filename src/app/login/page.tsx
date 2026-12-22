"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, GraduationCap, Lock, Mail, Moon, ShieldCheck, Sparkles, Sun, UserRound } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { clearMeCache } from "@/lib/me";
import { useI18n, useTheme } from "@/components/providers";
import { EduPulseLogo } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";
import { Button, Field } from "@/components/ui";

const DEMO_ACCOUNTS = [
  {
    email: "super@edupulse.demo",
    label: { ru: "Суперадминистратор", kz: "Суперадминистратор", en: "Super Admin" },
    desc: { ru: "Глобальная аналитика, центры, аудит", kz: "Жаһандық аналитика, орталықтар, аудит", en: "Global analytics, centers, audit" },
    icon: ShieldCheck,
    color: "#A78BFA",
    textOn: "#09090D",
  },
  {
    email: "admin@edupulse.demo",
    label: { ru: "Администратор", kz: "Әкімші", en: "Administrator" },
    desc: { ru: "Ученики, группы, расписание, отчёты", kz: "Оқушылар, топтар, кесте, есептер", en: "Students, groups, schedule, reports" },
    icon: UserRound,
    color: "#E879F9",
    textOn: "#09090D",
  },
  {
    email: "teacher@edupulse.demo",
    label: { ru: "Преподаватель", kz: "Оқытушы", en: "Teacher" },
    desc: { ru: "Мои группы, журнал, проверка работ", kz: "Топтарым, журнал, жұмыстарды тексеру", en: "My groups, journal, grading" },
    icon: GraduationCap,
    color: "#E8D5AD",
    textOn: "#09090D",
  },
  {
    email: "student@edupulse.demo",
    label: { ru: "Ученик", kz: "Оқушы", en: "Student" },
    desc: { ru: "XP, достижения, курсы, портфолио", kz: "XP, жетістіктер, курстар, портфолио", en: "XP, achievements, courses, portfolio" },
    icon: Sparkles,
    color: "#4ADE80",
    textOn: "#09090D",
  },
  {
    email: "parent@edupulse.demo",
    label: { ru: "Родитель", kz: "Ата-ана", en: "Parent" },
    desc: { ru: "Посещаемость, прогресс, отзывы", kz: "Қатысу, прогресс, пікірлер", en: "Attendance, progress, feedback" },
    icon: UserRound,
    color: "#FB7185",
    textOn: "#FFFFFF",
  },
];

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { theme, toggle } = useTheme();
  const { locale, t } = useI18n();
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
      clearMeCache();
      await api.post("/api/auth/login", { email: em, password: pw });
      router.replace(next.startsWith("/") ? next : "/dashboard");
      router.refresh();
    } catch (e) {
      setError(errMsg(e));
      setLoading(null);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg text-ink">
      <div className="mesh pointer-events-none fixed inset-0 opacity-85" />
      <div className="grid-bg pointer-events-none fixed inset-0 opacity-45" />

      <div className="relative z-10 mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left Visual Showcase with 3D Neural Core */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55 }}
          className="relative hidden flex-col justify-between overflow-hidden border-r border-border/70 p-10 xl:p-14 lg:flex"
        >
          <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/15 blur-3xl animate-aurora-drift" />
          <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-secondary/12 blur-3xl" />

          <div className="relative z-10 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
              <ArrowLeft className="h-4 w-4" /> {locale === "kz" ? "Басты бетке" : locale === "en" ? "Back to home" : "На главную"}
            </Link>
            <EduPulseLogo variant="hero" subtitle="Spatial EdTech OS" />
          </div>

          <div className="relative z-10 my-auto py-4">
            <div className="surface-crystal relative overflow-hidden rounded-3xl p-4">
              <NeuralCoreDynamic size="lg" />
              <div className="pointer-events-none absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs">
                <span className="glass-tooltip rounded-full px-3 py-1 font-medium text-primary">
                  Crystal Intelligence · 13.0
                </span>
                <span className="glass-tooltip rounded-full px-3 py-1 text-ink-2">
                  {locale === "kz" ? "5 рөл · Real SQLite" : locale === "en" ? "5 Roles · Real SQLite" : "5 ролей · Real SQLite"}
                </span>
              </div>
            </div>

            <div className="mt-6 max-w-xl">
              <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.025em] xl:text-4xl">
                {locale === "kz" ? (
                  <>Өсудің <span className="text-gradient">әр қадамы</span> көрінетін оқу</>
                ) : locale === "en" ? (
                  <>Learning where <span className="text-gradient">every step</span> of growth is visible</>
                ) : (
                  <>Учёба, где виден <span className="text-gradient">каждый шаг</span> роста</>
                )}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {locale === "kz"
                  ? "Қатысу аналитикасы, ашық XP тізілімі, модульді курстар, сабақ кестесі, AI-көмекші және Telegram-бот бір қорғалған экожүйеде."
                  : locale === "en"
                  ? "Live attendance analytics, transparent XP ledger, modular courses, smart schedule, AI companion, and Telegram bot in one secure ecosystem."
                  : "Живая аналитика посещаемости, прозрачный реестр XP, курсы с модулями, календарь занятий, AI-помощник и Telegram-бот в единой защищённой экосистеме."}
              </p>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 glass-panel rounded-2xl p-4 text-xs text-ink-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>Сессии защищены HttpOnly JWT, а доступ к данным строго изолирован по центру, группе и семье.</span>
          </div>
        </motion.div>

        {/* Right Auth Panel */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06 }}
          className="flex flex-col justify-center px-4 py-8 sm:px-8 lg:px-12"
        >
          <div className="mb-6 flex items-center justify-between gap-2">
            <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 lg:hidden">
              <ArrowLeft className="h-4 w-4" /> {locale === "kz" ? "Басты бетке" : locale === "en" ? "Back to home" : "На главную"}
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <LocaleSwitcher />
              <button
                type="button"
                onClick={toggle}
                className="btn-icon border border-border bg-surface/80"
                aria-label="Сменить тему"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4 text-primary" />}
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md space-y-5">
            <div className="glass-floating rounded-xl2 card-pad border-border/90">
              <p className="eyebrow text-primary">{t("login_eyebrow")}</p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">{t("login_title")}</h2>
              <p className="mt-1 text-sm text-ink-2">
                {process.env.NEXT_PUBLIC_ENABLE_DEMO !== "false"
                  ? t("login_sub")
                  : locale === "kz"
                  ? "Есептік жазбаңыздың деректерін енгізіңіз."
                  : locale === "en"
                  ? "Enter your account credentials to continue."
                  : "Введите данные вашей учётной записи для входа."}
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void doLogin(email, password);
                }}
                className="mt-5 space-y-4"
              >
                <Field label="Email" required>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@edupulse.demo"
                      className="input pl-10"
                    />
                  </div>
                </Field>
                <Field label={locale === "kz" ? "Құпия сөз" : locale === "en" ? "Password" : "Пароль"} required>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
                    <input
                      type={show ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShow((v) => !v)}
                      aria-label={show ? (locale === "en" ? "Hide password" : "Скрыть пароль") : (locale === "en" ? "Show password" : "Показать пароль")}
                      className="absolute right-2.5 top-2 rounded-lg p-1 text-muted hover:text-ink"
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>

                {error && <div className="rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{error}</div>}

                <Button type="submit" loading={loading === email && loading !== null} className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
                  {locale === "kz" ? "Кабинетке кіру" : locale === "en" ? "Sign in" : "Войти в кабинет"}
                </Button>
              </form>
            </div>

            {process.env.NEXT_PUBLIC_ENABLE_DEMO !== "false" && (
              <div className="surface-solid rounded-xl2 card-pad">
                <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Мгновенный демо-вход</p>
                  <p className="mt-0.5 text-xs text-ink-2">Все 5 ролей готовы к проверке</p>
                </div>
                <span className="kbd">Demo1234!</span>
              </div>
              <div className="grid gap-2">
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
                      className="flex items-center gap-3 rounded-xl border border-border bg-elevated/55 px-3 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:bg-elevated disabled:opacity-50"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: a.color, color: a.textOn }}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-ink">{a.label[locale]}</div>
                        <div className="truncate text-[11px] text-ink-2">{a.desc[locale]}</div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                    </button>
                  );
                })}
              </div>
            </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
