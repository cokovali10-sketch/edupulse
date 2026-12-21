"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, Flame, Plus, Target, Trash2 } from "lucide-react";
import { api, errMsg, fmtDateTime, fmtTime } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/providers";
import { XpTrendChart } from "@/components/charts";
import { AnimatedNumber, ScrollReveal, StaggerGrid, StaggerItem } from "@/components/motion";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";
import { ActivityHeatmap, Badge, Card, EmptyState, LevelPill, ProgressBar, ProgressRing, RarityBadge, SectionTitle, StatCard } from "@/components/ui";

export interface StudentDashData {
  studentId: number;
  timezone: string;
  period: "week" | "month" | "year";
  level: {
    level: number | { level: number; name: string; xp_required?: number };
    name?: string;
    xp: number;
    xpToNext?: number;
    xpToNextLevel?: number;
    progress?: number;
    progressPercent?: number;
    next?: { level: number; name: string } | null;
    nextLevel?: { level: number; name: string } | null;
  };
  stats: {
    attended: number;
    totalSessions?: number;
    attendanceTotal?: number;
    attendanceRate?: number;
    attendanceRatePercent?: number;
    currentStreak: number;
    maxStreak: number;
    modulesCompleted: number;
    projects: number;
    assignmentsReviewed: number;
  };
  achievements: { id: number; name: string; description: string; rarity: string; awarded_at: string }[];
  achievementsTotal: number;
  recentXp: { id: number; amount: number; reason: string; created_at: string }[];
  xpSeries: { date: string; xp: number }[];
  levelHistory: { level: number; name: string; created_at: string }[];
  assignmentSummary: { total: number; submitted: number; reviewed: number };
  upcoming: { id: number; title: string; starts_at: string; room: string | null; group_name: string; teacher: string | null }[];
  assignments: { id: number; title: string; due_at: string | null; xp_reward: number; group_name: string; submission_status: string | null }[];
  groupProgress: { groupId: number; courseId: number | null; name: string; course: string | null; teacher: string | null; modulesTotal: number; modulesDone: number; progress: number; attendanceRate: number }[];
  portfolio: { slug: string; is_public: number } | null;
}

export function StudentDashboardView({
  d,
  period,
  onPeriodChange,
}: {
  d: StudentDashData;
  period: "week" | "month" | "year";
  onPeriodChange: (p: "week" | "month" | "year") => void;
}) {
  const lvlObj = typeof d.level.level === "object" && d.level.level !== null ? d.level.level : { level: d.level.level, name: d.level.name ?? "" };
  const lvlNum = Number(lvlObj.level ?? 1);
  const lvlName = String(lvlObj.name ?? d.level.name ?? "");
  const nextLvl = d.level.next ?? d.level.nextLevel ?? null;
  const progressPct = Number(d.level.progress ?? d.level.progressPercent ?? 0);
  const xpToNext = Number(d.level.xpToNext ?? d.level.xpToNextLevel ?? 0);
  const attRate = Number(d.stats.attendanceRate ?? d.stats.attendanceRatePercent ?? 0);
  const totalSess = Number(d.stats.attendanceTotal ?? d.stats.totalSessions ?? 0);

  return (
    <div className="space-y-6">
      {/* Level banner with 3D Neural Core */}
      <Card variant="elevated" className="card-pad relative overflow-hidden border-primary/35">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <ProgressRing value={progressPct} size={92} stroke={8} sub="уровень" />
            <div>
              <LevelPill level={lvlNum} name={lvlName} xp={d.level.xp} />
              <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                <AnimatedNumber value={d.level.xp} suffix=" XP" />
              </h2>
              <p className="mt-1 text-sm text-ink-2">
                {nextLvl ? `До уровня ${nextLvl.level} «${nextLvl.name}» осталось ${xpToNext} XP` : "Достигнут максимальный уровень!"}
              </p>
              <div className="mt-3 max-w-sm space-y-1.5">
                <ProgressBar value={progressPct} tone="primary" />
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link href="/assignments" className="text-xs font-semibold text-primary hover:underline">Открыть задания →</Link>
                  {d.portfolio && (
                    <Link href="/portfolio" className="text-xs font-semibold text-secondary hover:underline">Моё портфолио →</Link>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="hidden w-56 shrink-0 md:block">
            <NeuralCoreDynamic size="sm" />
          </div>
        </div>
      </Card>

      {/* KPIs */}
      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem><StatCard label="Посещаемость" value={`${attRate}%`} hint={`${d.stats.attended} из ${totalSess} занятий`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" /></StaggerItem>
        <StaggerItem><StatCard label="Серия посещений" value={<AnimatedNumber value={d.stats.currentStreak} />} hint={`Рекорд: ${d.stats.maxStreak}`} icon={<Flame className="h-5 w-5" />} tone="warning" /></StaggerItem>
        <StaggerItem><StatCard label="Задания" value={`${d.assignmentSummary.reviewed}/${d.assignmentSummary.total}`} hint={`Сдано: ${d.assignmentSummary.submitted}`} icon={<BookOpen className="h-5 w-5" />} tone="accent" /></StaggerItem>
        <StaggerItem><StatCard label="Достижения" value={<AnimatedNumber value={d.achievementsTotal} />} hint={`Модулей: ${d.stats.modulesCompleted}`} icon={<Award className="h-5 w-5" />} tone="primary" /></StaggerItem>
      </StaggerGrid>

      {d.xpSeries.length > 0 && (
        <ScrollReveal>
          <Card className="card-pad">
            <SectionTitle title="Календарь учебной активности" sub="Ваши ежедневные начисления XP" />
            <ActivityHeatmap data={d.xpSeries.map((x) => ({ date: x.date, count: x.xp }))} />
          </Card>
        </ScrollReveal>
      )}

      {/* XP Chart + Level History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-8">
          <SectionTitle
            title="Начисленный XP"
            sub="Динамика по дням"
            action={
              <div className="flex items-center gap-1 rounded-xl border border-border bg-bg-alt/70 p-0.5">
                {([["week", "7д"], ["month", "14д"], ["year", "30д"]] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onPeriodChange(k)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${period === k ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            }
          />
          {d.xpSeries.some((x) => x.xp > 0) ? (
            <XpTrendChart data={d.xpSeries} />
          ) : (
            <EmptyState title="За выбранный период начислений XP не было" />
          )}
        </Card>

        <Card className="card-pad lg:col-span-4">
          <SectionTitle title="История уровней" sub="Путь развития" />
          {d.levelHistory.length === 0 ? (
            <EmptyState title="Вы на стартовом уровне" text="Посещайте занятия и сдавайте задания, чтобы повышать уровень." />
          ) : (
            <div className="space-y-2.5">
              {d.levelHistory.map((lv) => (
                <div key={lv.level} className="flex items-center justify-between rounded-xl border border-border/70 bg-elevated/40 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 font-bold text-accent">{lv.level}</span>
                    <span className="font-semibold text-ink">{lv.name}</span>
                  </div>
                  <span className="text-[11px] text-muted">{fmtDateTime(lv.created_at, d.timezone)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Courses + Assignments + Upcoming */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-5">
          <SectionTitle title="Мои курсы и группы" />
          {d.groupProgress.length === 0 ? (
            <EmptyState title="Вы пока не записаны в группы" />
          ) : (
            <div className="space-y-3">
              {d.groupProgress.map((g) => (
                <div key={g.groupId} className="rounded-xl border border-border/70 bg-elevated/40 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    {g.courseId ? (
                      <Link href={`/courses/${g.courseId}`} className="text-sm font-semibold hover:text-accent">{g.course || g.name}</Link>
                    ) : (
                      <span className="text-sm font-semibold">{g.name}</span>
                    )}
                    <Badge tone="success">{g.attendanceRate}% пос.</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{g.name}{g.teacher ? ` · ${g.teacher}` : ""}</p>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-muted">
                    <span>Модули: {g.modulesDone}/{g.modulesTotal}</span>
                    <span>{g.progress}%</span>
                  </div>
                  <ProgressBar value={g.progress} tone="accent" className="mt-1.5" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad lg:col-span-4">
          <SectionTitle title="Активные задания" action={<Link href="/assignments" className="text-xs text-accent hover:underline">Все</Link>} />
          {d.assignments.length === 0 ? (
            <EmptyState title="Невыполненных заданий нет" />
          ) : (
            <div className="space-y-2.5">
              {d.assignments.map((a) => (
                <Link key={a.id} href={`/assignments?open=${a.id}`} className="block rounded-xl border border-border/70 bg-elevated/40 p-3 hover:border-primary/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{a.title}</span>
                    <Badge tone="primary">+{a.xp_reward} XP</Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {a.group_name}{a.due_at ? ` · до ${fmtDateTime(a.due_at, d.timezone)}` : ""}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad lg:col-span-3">
          <SectionTitle title="Ближайшие уроки" action={<Link href="/schedule" className="text-xs text-accent hover:underline">Календарь</Link>} />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Занятий нет" />
          ) : (
            <div className="space-y-2.5">
              {d.upcoming.map((u) => (
                <div key={u.id} className="rounded-xl border border-border/70 bg-elevated/35 p-3">
                  <div className="text-xs font-semibold text-ink">{u.title}</div>
                  <div className="mt-1 text-[11px] text-muted">{fmtTime(u.starts_at, d.timezone)}{u.room ? ` · каб. ${u.room}` : ""}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Achievements + Recent XP */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="card-pad">
          <SectionTitle title="Последние достижения" action={<Link href="/achievements" className="text-xs text-accent hover:underline">Все достижения</Link>} />
          {d.achievements.length === 0 ? (
            <EmptyState title="Достижений пока нет" />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {d.achievements.map((a) => (
                <div key={a.id} className="rounded-xl border border-border/70 bg-elevated/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold">{a.name}</span>
                    <RarityBadge rarity={a.rarity} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted line-clamp-2">{a.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title="Последние начисления XP" />
          {d.recentXp.length === 0 ? (
            <EmptyState title="Записей XP пока нет" />
          ) : (
            <div className="space-y-2">
              {d.recentXp.slice(0, 6).map((x) => (
                <div key={x.id} className="flex items-center justify-between rounded-xl border border-border/60 bg-bg-alt/60 px-3 py-2 text-xs">
                  <span className="truncate text-ink">{x.reason}</span>
                  <Badge tone={x.amount > 0 ? "success" : "danger"}>{x.amount > 0 ? `+${x.amount}` : x.amount} XP</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <PersonalGoalsWidget />
    </div>
  );
}

function PersonalGoalsWidget() {
  const toast = useToast();
  const goals = useApi<{ items: { id: number; title: string; target_value: number; current_value: number; unit: string; status: string }[] }>("/api/goals");
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    try {
      await api.post("/api/goals", { title: title.trim(), targetValue: 100, unit: "%" });
      setTitle("");
      goals.reload();
      toast.success("Цель добавлена");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setAdding(false);
    }
  }

  async function stepGoal(id: number, cur: number, target: number) {
    const next = Math.min(target, cur + 25);
    try {
      await api.patch("/api/goals", { id, currentValue: next });
      goals.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  async function removeGoal(id: number) {
    try {
      await api.del(`/api/goals?id=${id}`);
      goals.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  const items = goals.data?.items ?? [];

  return (
    <Card className="card-pad">
      <SectionTitle title="Персональные цели" sub="Ваши учебные ориентиры на неделю и месяц" />
      <form onSubmit={addGoal} className="mb-4 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Новая цель, например: Закрыть 3 модуля Python"
          className="input flex-1 text-xs"
        />
        <button type="submit" disabled={adding || !title.trim()} className="btn-primary btn-sm shrink-0">
          <Plus className="h-3.5 w-3.5" /> Добавить
        </button>
      </form>
      {items.length === 0 ? (
        <EmptyState icon={<Target className="h-5 w-5" />} title="Целей пока нет" text="Добавьте первую личную цель и отслеживайте прогресс." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((g) => {
            const pct = Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100));
            return (
              <div key={g.id} className="surface-solid rounded-xl p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-ink">{g.title}</span>
                  <div className="flex items-center gap-1">
                    {g.status === "completed" ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <button type="button" onClick={() => void stepGoal(g.id, g.current_value, g.target_value)} className="rounded-md bg-primary/15 px-2 py-0.5 font-semibold text-primary hover:bg-primary/25">
                        +25%
                      </button>
                    )}
                    <button type="button" onClick={() => void removeGoal(g.id)} className="p-1 text-muted hover:text-danger" aria-label="Удалить цель">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                  <span>Прогресс</span>
                  <span className="kpi-num text-ink">{pct}%</span>
                </div>
                <ProgressBar value={pct} tone={g.status === "completed" ? "success" : "primary"} className="mt-1.5" />
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
