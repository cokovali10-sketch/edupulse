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
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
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
import { Avatar, cn } from "@/components/ui";
import { useTheme, useToast } from "@/components/providers";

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
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState<"notif" | "user" | null>(null);
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [unread, setUnread] = useState(initialUnread);
  const [notifLoading, setNotifLoading] = useState(false);
  const topbarRef = useRef<HTMLDivElement>(null);

  const permSet = useMemo(() => new Set(permissions), [permissions]);
  const has = useCallback((p: string) => permSet.has(p), [permSet]);

  const loadNotifs = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await api.get<{ items: NotifItem[]; unread: number }>("/api/notifications?limit=25");
      setNotifs(res.items);
      setUnread(res.unread);
    } catch {
      /* silent polling failure */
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
      if (e.key === "Escape") setMenu(null);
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

  const nav = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-5 pt-5 pb-4" onClick={() => setMobileOpen(false)}>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-white shadow-glow">
          <Sparkles className="h-5 w-5" />
        </span>
        <span className="font-display text-lg font-bold tracking-tight">EduPulse</span>
        {user.isDemo && <span className="badge bg-warning/15 text-warning">demo</span>}
      </Link>

      <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {SECTIONS.map((sec) => {
          const visible = sec.items.filter((it) => it.show(user.role, has));
          if (visible.length === 0) return null;
          return (
            <div key={sec.title}>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/80">{sec.title}</p>
              <div className="space-y-0.5">
                {visible.map((it) => {
                  const active = pathname === it.href || pathname.startsWith(`${it.href}/`);
                  const label = typeof it.label === "function" ? it.label(user.role) : it.label;
                  const Icon = it.icon;
                  return (
                    <Link
                      key={it.href}
                      href={it.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                        active ? "bg-primary/15 text-ink" : "text-muted hover:bg-ink/[0.045] hover:text-ink",
                      )}
                    >
                      {active && <motion.span layoutId="nav-active" className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary" transition={{ duration: 0.25 }} />}
                      <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-accent" : "text-muted group-hover:text-ink")} />
                      <span className="flex-1 truncate">{label}</span>
                      {active && <ChevronRight className="h-3.5 w-3.5 text-accent" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-line/10 p-3">
        <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.03] p-3">
          <Avatar name={user.name} color={user.avatarColor} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-[11px] text-muted">{ROLE_RU[user.role] ?? user.role}</p>
          </div>
        </div>
        {user.orgName && (
          <p className="mt-2 flex items-center gap-1.5 truncate px-1 text-[11px] text-muted">
            <Building2 className="h-3 w-3 shrink-0" /> {user.orgName}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg">
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="mesh absolute inset-x-0 top-0 h-[520px] opacity-60" />
        <div className="grid-bg absolute inset-x-0 top-0 h-[520px] opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      {/* Desktop sidebar */}
      <aside className="glass fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-line/10 lg:block">{nav}</aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="glass-strong absolute inset-y-0 left-0 w-[280px] max-w-[86vw] overflow-hidden"
            >
              <button className="btn-icon absolute right-3 top-4 z-10" onClick={() => setMobileOpen(false)} aria-label="Закрыть меню">
                <X className="h-4 w-4" />
              </button>
              {nav}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="relative z-10 flex min-h-screen flex-col lg:pl-[264px]">
        {/* Topbar */}
        <header className="glass sticky top-0 z-30 border-b border-line/10">
          <div ref={topbarRef} className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <button className="btn-icon lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Открыть меню">
                <Menu className="h-5 w-5" />
              </button>
              <span className="hidden items-center gap-2 text-sm text-muted sm:flex">
                <span className="font-medium text-ink">{user.orgName || "EduPulse"}</span>
                <span className="text-muted/50">/</span>
                <span>{ROLE_RU[user.role] ?? user.role}</span>
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button className="btn-icon" onClick={toggle} aria-label="Переключить тему" title="Переключить тему">
                {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  className="btn-icon relative"
                  onClick={() => {
                    const next = menu === "notif" ? null : "notif";
                    setMenu(next);
                    if (next) void loadNotifs();
                  }}
                  aria-label={`Уведомления${unread ? `, непрочитанных: ${unread}` : ""}`}
                  aria-expanded={menu === "notif"}
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {menu === "notif" && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="glass-strong absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl shadow-soft"
                    >
                      <div className="flex items-center justify-between border-b border-line/10 px-4 py-3">
                        <p className="text-sm font-semibold">Уведомления</p>
                        <button className="text-xs text-primary hover:text-accent disabled:opacity-50" disabled={unread === 0} onClick={() => void markRead()}>
                          Прочитать все
                        </button>
                      </div>
                      <div className="max-h-[min(60vh,420px)] overflow-y-auto">
                        {notifLoading && notifs.length === 0 ? (
                          <div className="space-y-2 p-4">
                            <div className="skeleton h-12" />
                            <div className="skeleton h-12" />
                          </div>
                        ) : notifs.length === 0 ? (
                          <p className="px-4 py-10 text-center text-sm text-muted">Уведомлений пока нет</p>
                        ) : (
                          notifs.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.read_at) void markRead(n.id);
                              }}
                              className={cn("flex w-full items-start gap-3 border-b border-line/8 px-4 py-3 text-left transition-colors last:border-0 hover:bg-ink/[0.035]", !n.read_at && "bg-primary/[0.06]")}
                            >
                              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-line/40" : "bg-primary")} />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium leading-snug">{n.title}</span>
                                {n.body && <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted">{n.body}</span>}
                                <span className="mt-1 block text-[11px] text-muted/80">{fmtRelative(n.created_at)}</span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* User menu */}
              <div className="relative ml-1">
                <button
                  className="flex items-center gap-2 rounded-xl p-1 pr-2 transition-colors hover:bg-ink/[0.05]"
                  onClick={() => setMenu(menu === "user" ? null : "user")}
                  aria-label="Меню пользователя"
                  aria-expanded={menu === "user"}
                >
                  <Avatar name={user.name} color={user.avatarColor} size={34} />
                  <span className="hidden max-w-[140px] truncate text-sm font-medium md:block">{user.name.split(" ")[0]}</span>
                </button>
                <AnimatePresence>
                  {menu === "user" && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="glass-strong absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl shadow-soft"
                    >
                      <div className="border-b border-line/10 px-4 py-3">
                        <p className="truncate text-sm font-semibold">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                        <span className="badge mt-2 bg-primary/15 text-accent">{ROLE_RU[user.role] ?? user.role}</span>
                      </div>
                      <div className="p-1.5">
                        <Link href="/profile" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink">
                          <UserRound className="h-4 w-4" /> Профиль и пароль
                        </Link>
                        {has("telegram.link") && (
                          <Link href="/telegram" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink">
                            <Send className="h-4 w-4" /> Привязка Telegram
                          </Link>
                        )}
                        {user.portfolioSlug && (
                          <Link href="/portfolio" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink">
                            <FolderKanban className="h-4 w-4" /> Портфолио
                          </Link>
                        )}
                        <button onClick={() => void logout()} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-danger transition-colors hover:bg-danger/10">
                          <LogOut className="h-4 w-4" /> Выйти из аккаунта
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
