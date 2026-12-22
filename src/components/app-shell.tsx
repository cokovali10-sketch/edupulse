"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Flame,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { api, errMsg, fmtRelative, ROLE_RU } from "@/lib/client";
import { clearMeCache } from "@/lib/me";
import { Avatar, cn } from "@/components/ui";
import { EduPulseLogo } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { CommandCenter } from "@/components/command-center";
import { PageTransition, ScrollProgressBar } from "@/components/motion";
import { useI18n, useTheme, useToast } from "@/components/providers";

export interface ShellUser {
  id: number;
  name: string;
  email: string;
  role: string;
  avatarColor: string | null;
  isDemo: boolean;
  orgName: string | null;
  portfolioSlug?: string | null;
  studentId?: number | null;
}

interface NavItem {
  href: string;
  label: string | ((role: string) => string);
  icon: React.ComponentType<{ className?: string }>;
  show: (role: string, has: (p: string) => boolean) => boolean;
}

const NAV_LOCALE: Record<string, { kz: string; en: string }> = {
  Обзор: { kz: "Шолу", en: "Overview" },
  Дашборд: { kz: "Дашборд", en: "Dashboard" },
  Обучение: { kz: "Оқыту", en: "Learning" },
  Расписание: { kz: "Сабақ кестесі", en: "Schedule" },
  Посещаемость: { kz: "Қатысу", en: "Attendance" },
  Задания: { kz: "Тапсырмалар", en: "Assignments" },
  Курсы: { kz: "Курстар", en: "Courses" },
  "Карта знаний": { kz: "Білім картасы", en: "Knowledge Map" },
  "Live Academy": { kz: "Live Academy", en: "Live Academy" },
  Группы: { kz: "Топтар", en: "Groups" },
  "Мои группы": { kz: "Менің топтарым", en: "My Groups" },
  Достижения: { kz: "Жетістіктер", en: "Achievements" },
  Рейтинг: { kz: "Рейтинг", en: "Leaderboard" },
  Люди: { kz: "Адамдар", en: "People" },
  Ученики: { kz: "Оқушылар", en: "Students" },
  "Мои дети": { kz: "Менің балаларым", en: "My Children" },
  "Мой профиль": { kz: "Менің профилім", en: "My Profile" },
  Преподаватели: { kz: "Оқытушылар", en: "Teachers" },
  Пользователи: { kz: "Пайдаланушылар", en: "Users" },
  Аналитика: { kz: "Аналитика", en: "Analytics" },
  Отчёты: { kz: "Есептер", en: "Reports" },
  Развитие: { kz: "Даму", en: "Growth" },
  Портфолио: { kz: "Портфолио", en: "Portfolio" },
  "Моё портфолио": { kz: "Менің портфолиом", en: "My Portfolio" },
  "AI-помощник": { kz: "AI-көмекші", en: "AI Assistant" },
  Telegram: { kz: "Telegram", en: "Telegram" },
  Система: { kz: "Жүйе", en: "System" },
  Настройки: { kz: "Баптаулар", en: "Settings" },
  Профиль: { kz: "Профиль", en: "Profile" },
};

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Обзор",
    items: [{ href: "/dashboard", label: "Дашборд", icon: LayoutDashboard, show: (_r, h) => h("dashboard.view") }],
  },
  {
    title: "Обучение",
    items: [
      { href: "/schedule", label: "Расписание", icon: CalendarDays, show: (_r, h) => h("schedule.view") },
      { href: "/attendance", label: "Посещаемость", icon: ClipboardCheck, show: (_r, h) => h("attendance.view") },
      { href: "/assignments", label: "Задания", icon: ClipboardList, show: (_r, h) => h("assignments.view") },
      { href: "/courses", label: "Курсы", icon: BookOpen, show: (_r, h) => h("courses.view") },
      { href: "/knowledge-map", label: "Карта знаний", icon: Compass, show: (_r, h) => h("courses.view") },
      { href: "/academy", label: "Live Academy", icon: Flame, show: (_r, h) => h("achievements.view") },
      { href: "/groups", label: (r) => (r === "STUDENT" ? "Мои группы" : "Группы"), icon: Users, show: (_r, h) => h("groups.view") },
      { href: "/achievements", label: "Достижения", icon: Award, show: (_r, h) => h("achievements.view") },
      { href: "/leaderboard", label: "Рейтинг", icon: Trophy, show: (_r, h) => h("leaderboard.view") },
    ],
  },
  {
    title: "Люди",
    items: [
      { href: "/students", label: (r) => (r === "PARENT" ? "Мои дети" : r === "STUDENT" ? "Мой профиль" : "Ученики"), icon: GraduationCap, show: (_r, h) => h("students.view") },
      { href: "/teachers", label: "Преподаватели", icon: UserRound, show: (r, h) => r !== "TEACHER" && h("teachers.view") },
      { href: "/users", label: "Пользователи", icon: Users, show: (_r, h) => h("users.manage") },
    ],
  },
  {
    title: "Аналитика",
    items: [{ href: "/reports", label: "Отчёты", icon: BarChart3, show: (_r, h) => h("reports.view") }],
  },
  {
    title: "Развитие",
    items: [
      { href: "/portfolio", label: (r) => (r === "STUDENT" ? "Моё портфолио" : "Портфолио"), icon: FolderKanban, show: (_r, h) => h("portfolio.manageOwn") || h("portfolio.viewAny") || h("portfolio.moderate") },
      { href: "/ai", label: "AI-помощник", icon: Bot, show: (_r, h) => h("ai.use") },
      { href: "/telegram", label: "Telegram", icon: Send, show: (_r, h) => h("telegram.link") },
    ],
  },
  {
    title: "Система",
    items: [
      { href: "/settings", label: "Настройки", icon: Settings, show: (_r, h) => h("settings.manage") || h("settings.view") },
      { href: "/profile", label: "Профиль", icon: UserRound, show: () => true },
    ],
  },
];

interface NotifItem {
  id: number;
  title: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
  type: string;
}

export function AppShell({
  user,
  permissions,
  unread: initialUnread,
  children,
}: {
  user: ShellUser;
  permissions: string[];
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [menu, setMenu] = useState<"notif" | "user" | null>(null);
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [unread, setUnread] = useState(initialUnread);
  const [notifLoading, setNotifLoading] = useState(false);
  const [fx3d, setFx3d] = useState(true);
  const topbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("edupulse-sidebar-collapsed") === "1");
      setFx3d(localStorage.getItem("edupulse-3d") !== "off");
    } catch {
      /* ignore */
    }
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  function toggle3d() {
    const next = !fx3d;
    setFx3d(next);
    try {
      localStorage.setItem("edupulse-3d", next ? "on" : "off");
    } catch {
      /* ignore */
    }
    toast.toast(next ? "3D-сцены включены (обновите при необходимости)" : "3D-сцены отключены для экономии заряда");
  }

  function toggleCollapsed() {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem("edupulse-sidebar-collapsed", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const permSet = useMemo(() => new Set(permissions), [permissions]);
  const has = useCallback((p: string) => permSet.has(p), [permSet]);

  const loadNotifs = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await api.get<{ items: NotifItem[]; unread: number }>("/api/notifications?limit=25");
      setNotifs(res.items);
      setUnread(res.unread);
    } catch {
      /* silent polling */
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifs();
    const t = setInterval(() => void loadNotifs(), 45_000);
    return () => clearInterval(t);
  }, [loadNotifs]);

  useEffect(() => {
    setMobileOpen(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function logout() {
    try {
      clearMeCache();
      await api.post("/api/auth/logout");
      router.replace("/login");
      router.refresh();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function markRead(id?: number) {
    setNotifs((arr) => arr.map((n) => (id === undefined || n.id === id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n)));
    try {
      const res = await api.post<{ unread: number }>("/api/notifications", id === undefined ? { all: true } : { id });
      setUnread(res.unread);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const { locale } = useI18n();
  const visibleSections = useMemo(
    () =>
      SECTIONS.map((s) => ({
        ...s,
        items: s.items.filter((i) => i.show(user.role, has)),
      })).filter((s) => s.items.length > 0),
    [user.role, has],
  );

  const sidebarBody = (isCompact: boolean, isMobile = false) => (
    <div className="flex h-full flex-col border-r border-border/80 bg-sidebar">
      <div className={cn("flex h-16 shrink-0 items-center border-b border-border/80", isCompact ? "justify-center px-2" : "justify-between px-4")}>
        <Link href="/dashboard" className="overflow-hidden">
          <EduPulseLogo variant={isCompact ? "compact" : "full"} subtitle={user.orgName || "Образовательный центр"} />
        </Link>
        {isMobile ? (
          <button type="button" className="btn-icon" onClick={() => setMobileOpen(false)} aria-label="Закрыть меню">
            <X className="h-5 w-5" />
          </button>
        ) : (
          !isCompact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="btn-icon hidden lg:inline-flex"
              title="Свернуть боковую панель"
              aria-label="Свернуть боковую панель"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {isCompact && !isMobile && (
        <div className="flex justify-center border-b border-border/60 py-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="btn-icon"
            title="Развернуть боковую панель"
            aria-label="Развернуть боковую панель"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className={cn("no-scrollbar flex-1 space-y-5 overflow-y-auto py-4", isCompact ? "px-2" : "px-3")} aria-label="Боковая навигация">
        {visibleSections.map((sec) => (
          <div key={sec.title}>
            {!isCompact && <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/75">{locale === "ru" ? sec.title : (NAV_LOCALE[sec.title]?.[locale] ?? sec.title)}</p>}
            <ul className="space-y-1">
              {sec.items.map((item) => {
                const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
                const rawLabel = typeof item.label === "function" ? item.label(user.role) : item.label;
                const label = locale === "ru" ? rawLabel : (NAV_LOCALE[rawLabel]?.[locale] ?? rawLabel);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={isCompact ? label : undefined}
                      className={cn(
                        "group relative flex items-center rounded-xl text-sm font-medium transition-all",
                        isCompact ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                        active
                          ? "bg-primary/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-primary)/0.38)]"
                          : "text-ink-2 hover:bg-elevated/70 hover:text-ink",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={isMobile ? "ep-nav-active-mob" : "ep-nav-active-desk"}
                          transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gradient-to-b from-primary via-secondary to-sky shadow-[0_0_10px_rgb(var(--c-primary)/0.65)]"
                        />
                      )}
                      <Icon className={cn("h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105", active ? "text-primary" : "text-muted group-hover:text-ink")} />
                      {!isCompact && <span className="truncate">{label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("border-t border-border/80", isCompact ? "p-2" : "p-3")}>
        {!isCompact && user.portfolioSlug && (
          <Link
            href={`/p/${user.portfolioSlug}`}
            target="_blank"
            className="mb-2.5 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-accent transition-all hover:bg-primary/15"
          >
            <span>Публичное портфолио</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
        <Link
          href="/profile"
          title={isCompact ? `${user.name} (${ROLE_RU[user.role] || user.role})` : undefined}
          className={cn(
            "flex items-center rounded-xl border border-border/60 bg-elevated/45 transition-colors hover:border-primary/40",
            isCompact ? "justify-center p-2" : "gap-2.5 px-2.5 py-2",
          )}
        >
          <Avatar name={user.name} color={user.avatarColor} size={32} />
          {!isCompact && (
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-semibold text-ink">{user.name}</div>
              <div className="truncate text-[11px] text-muted">{ROLE_RU[user.role] || user.role}</div>
            </div>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-bg text-ink">
      <ScrollProgressBar />
      <div className="mesh pointer-events-none fixed inset-0 z-0 opacity-75" />
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-30 hidden border-r border-border/75 transition-[width] duration-200 lg:block",
          collapsed ? "w-[74px]" : "w-[260px]",
        )}
      >
        {sidebarBody(collapsed, false)}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-10 h-full w-[272px] border-r border-border bg-sidebar shadow-soft"
            >
              {sidebarBody(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main area */}
      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[74px]" : "lg:pl-[260px]")}>
        <header
          ref={topbarRef}
          className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border/80 bg-bg/85 px-4 backdrop-blur-xl sm:px-6"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn-icon shrink-0 lg:hidden"
              aria-label="Открыть меню"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-xs text-muted sm:flex">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="truncate font-medium text-ink">{user.orgName || "EduPulse"}</span>
              <span className="hidden text-border xl:inline">/</span>
              <span className="hidden truncate rounded-md bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted xl:inline-flex">{ROLE_RU[user.role] || user.role}</span>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LocaleSwitcher className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="surface-solid flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs text-muted transition-colors hover:border-primary/45 hover:text-ink sm:px-3"
              aria-label="Глобальный поиск и команды"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="hidden lg:inline">{t("search_placeholder")}</span>
              <span className="kbd hidden sm:inline">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={toggle}
              className="btn-icon"
              aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}
              title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-warning" /> : <Moon className="h-4 w-4 text-primary" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenu(menu === "notif" ? null : "notif");
                void loadNotifs();
              }}
              className="btn-icon relative"
              aria-label="Уведомления"
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenu(menu === "user" ? null : "user")}
              className="flex items-center gap-2 rounded-xl border border-transparent p-1 pr-2 transition-colors hover:border-border hover:bg-elevated/60"
            >
              <Avatar name={user.name} color={user.avatarColor} size={30} />
              <span className="hidden max-w-[140px] truncate text-xs font-medium text-ink sm:inline">{user.name}</span>
            </button>

            {/* Notifications popover */}
            <AnimatePresence>
              {menu === "notif" && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  className="glass-strong absolute right-0 top-12 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl p-4 shadow-soft"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">Уведомления</span>
                      <div className="flex rounded-lg border border-border/80 bg-bg-alt/70 p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setNotifFilter("all")}
                          className={cn("rounded-md px-2 py-0.5", notifFilter === "all" ? "bg-primary text-on-primary" : "text-muted")}
                        >
                          Все
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter("unread")}
                          className={cn("rounded-md px-2 py-0.5", notifFilter === "unread" ? "bg-primary text-on-primary" : "text-muted")}
                        >
                          Новые
                        </button>
                      </div>
                    </div>
                    {unread > 0 && (
                      <button type="button" onClick={() => markRead()} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                        <Check className="h-3.5 w-3.5" />
                        Все
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {notifLoading && notifs.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">Загрузка…</p>
                    ) : notifs.filter((n) => notifFilter === "all" || !n.read_at).length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">Уведомлений нет</p>
                    ) : (
                      notifs
                        .filter((n) => notifFilter === "all" || !n.read_at)
                        .map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => !n.read_at && markRead(n.id)}
                          className={cn(
                            "w-full rounded-xl border p-3 text-left transition-colors",
                            n.read_at ? "border-border/50 bg-transparent opacity-70" : "border-primary/40 bg-primary/10",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-ink">{n.title}</span>
                            <span className="shrink-0 text-[10px] text-muted">{fmtRelative(n.created_at)}</span>
                          </div>
                          {n.body && <p className="mt-1 text-xs text-muted line-clamp-2">{n.body}</p>}
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}

              {menu === "user" && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  className="glass-dropdown absolute right-0 top-12 z-40 w-64 rounded-2xl p-2 shadow-soft"
                >
                  <div className="border-b border-border/70 px-3 py-2.5">
                    <div className="truncate text-sm font-semibold">{user.name}</div>
                    <div className="truncate text-xs text-muted">{user.email}</div>
                  </div>
                  <div className="py-1">
                    <Link href="/profile" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink hover:bg-elevated">
                      <UserRound className="h-4 w-4 text-muted" /> Профиль и безопасность
                    </Link>
                    {has("settings.view") && (
                      <Link href="/settings" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink hover:bg-elevated">
                        <Settings className="h-4 w-4 text-muted" /> Настройки центра
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={toggle3d}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated"
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-secondary" /> 3D-графика
                      </span>
                      <span className="text-xs text-primary">{fx3d ? "Вкл" : "Выкл"}</span>
                    </button>
                  </div>
                  <div className="border-t border-border/70 pt-1">
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"
                    >
                      <LogOut className="h-4 w-4" /> Выйти
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-3.5 pb-24 pt-5 sm:px-6 lg:px-8 lg:py-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Мобильная навигация"
        className="glass-nav no-print fixed inset-x-0 bottom-0 z-30 flex min-h-16 items-center justify-around border-t border-border/80 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {[
          { href: "/dashboard", label: "Обзор", icon: LayoutDashboard, ok: has("dashboard.view") },
          { href: "/schedule", label: "Уроки", icon: CalendarDays, ok: has("schedule.view") },
          { href: "/assignments", label: "Задания", icon: ClipboardList, ok: has("assignments.view") },
          { href: "/ai", label: "AI", icon: Bot, ok: has("ai.use") },
        ]
          .filter((i) => i.ok)
          .map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[46px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-all active:scale-95",
                  active ? "bg-primary/12 text-primary" : "text-ink-2 hover:text-ink",
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex min-h-[46px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium text-ink-2 transition-all active:scale-95 hover:text-ink"
        >
          <Menu className="h-5 w-5" />
          <span>Меню</span>
        </button>
      </nav>
      <CommandCenter open={cmdOpen} onClose={() => setCmdOpen(false)} role={user.role} />
    </div>
  );
}
