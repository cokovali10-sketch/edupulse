"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Compass,
  GraduationCap,
  Search,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/client";

interface SearchResult {
  query: string;
  pages: { href: string; title: string }[];
  students: { id: number; name: string; email: string }[];
  teachers: { id: number; name: string; specialization: string | null }[];
  courses: { id: number; title: string; level: string }[];
  groups: { id: number; name: string; course: string | null }[];
  assignments: { id: number; title: string; group_name: string }[];
  notifications: { id: number; title: string; created_at: string }[];
}

export function CommandCenter({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<SearchResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setTimeout(() => inputRef.current?.focus(), 40);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api.get<SearchResult>(`/api/search?q=${encodeURIComponent(q)}`);
        setRes(data);
      } catch {
        /* ignore search transient error */
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  function go(href: string) {
    onClose();
    router.push(href);
  }

  const quickActions = [
    ...(role === "ADMIN" || role === "SUPER_ADMIN"
      ? [
          { label: "Добавить ученика", href: "/students", icon: GraduationCap },
          { label: "Создать задание", href: "/assignments", icon: ClipboardList },
        ]
      : []),
    ...(role === "TEACHER"
      ? [
          { label: "Отметить посещаемость", href: "/attendance", icon: ClipboardCheck },
          { label: "Создать задание", href: "/assignments", icon: ClipboardList },
        ]
      : []),
    { label: "Карта знаний", href: "/knowledge-map", icon: Compass },
    { label: "Live Academy", href: "/academy", icon: Trophy },
    { label: "Расписание", href: "/schedule", icon: CalendarDays },
    { label: "AI-помощник", href: "/ai", icon: Bot },
  ].slice(0, 6);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center p-3 pt-[8vh] sm:p-6 sm:pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command Center и глобальный поиск"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="glass-modal relative flex max-h-[78vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-primary" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onClose();
                }}
                placeholder="Поиск учеников, курсов, групп, заданий, разделов..."
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              {loading && <span className="text-[11px] text-muted">Поиск…</span>}
              <button type="button" onClick={onClose} className="btn-icon h-7 w-7" aria-label="Закрыть поиск">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {!q.trim() && (
                <div>
                  <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Быстрые действия</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {quickActions.map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.href + a.label}
                          type="button"
                          onClick={() => go(a.href)}
                          className="surface-solid flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:border-primary/50 hover:bg-elevated"
                        >
                          <Icon className="h-4 w-4 text-primary" />
                          <span>{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {res && res.pages.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Разделы платформы</p>
                  <div className="space-y-1">
                    {res.pages.map((p) => (
                      <button
                        key={p.href}
                        type="button"
                        onClick={() => go(p.href)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-elevated/80"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-secondary" />
                        <span>{p.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.students.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Ученики</p>
                  <div className="space-y-1">
                    {res.students.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => go(`/students/${s.id}`)}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated/80"
                      >
                        <span className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-primary" /> {s.name}</span>
                        <span className="text-xs text-muted">{s.email}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.courses.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Курсы</p>
                  <div className="space-y-1">
                    {res.courses.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => go(`/courses/${c.id}`)}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated/80"
                      >
                        <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-secondary" /> {c.title}</span>
                        <span className="text-xs text-muted">{c.level}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.groups.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Группы</p>
                  <div className="space-y-1">
                    {res.groups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => go(`/groups/${g.id}`)}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated/80"
                      >
                        <span className="flex items-center gap-2"><Users className="h-4 w-4 text-accent" /> {g.name}</span>
                        {g.course && <span className="text-xs text-muted">{g.course}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.assignments.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Задания</p>
                  <div className="space-y-1">
                    {res.assignments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => go(`/assignments?open=${a.id}`)}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated/80"
                      >
                        <span className="flex items-center gap-2"><ClipboardList className="h-4 w-4 text-warning" /> {a.title}</span>
                        <span className="text-xs text-muted">{a.group_name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.teachers.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Преподаватели</p>
                  <div className="space-y-1">
                    {res.teachers.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => go("/teachers")}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-elevated/80"
                      >
                        <span className="flex items-center gap-2"><UserRound className="h-4 w-4 text-primary" /> {t.name}</span>
                        {t.specialization && <span className="text-xs text-muted">{t.specialization}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {res && res.notifications.length > 0 && (
                <div>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Уведомления</p>
                  <div className="space-y-1">
                    {res.notifications.map((n) => (
                      <div key={n.id} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-ink-2">
                        <Bell className="h-3.5 w-3.5 shrink-0 text-secondary" />
                        <span className="truncate">{n.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-[11px] text-muted">
              <span>Навигация с учётом вашей роли и прав RBAC</span>
              <span className="kbd">ESC</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
