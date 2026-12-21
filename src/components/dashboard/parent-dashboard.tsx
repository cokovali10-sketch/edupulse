"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Award, CalendarDays, ClipboardCheck, MessageSquare, Sparkles } from "lucide-react";
import { fmtDateTime, fmtTime } from "@/lib/client";
import { XpTrendChart } from "@/components/charts";
import { AnimatedNumber, ScrollReveal, SpotlightCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { AttendanceBadge, Badge, Card, EmptyState, LevelPill, ProgressBar, ProgressRing, RarityBadge, SectionTitle, StatCard } from "@/components/ui";

export interface ParentChildDash {
  studentId: number;
  name: string;
  level: {
    level: number | { level: number; name: string; xp_required?: number };
    name?: string;
    xp: number;
    progress?: number;
    progressPercent?: number;
    xpToNext?: number;
    xpToNextLevel?: number;
  };
  stats: {
    attendanceRate?: number;
    attendanceRatePercent?: number;
    attended: number;
    totalSessions?: number;
    attendanceTotal?: number;
    currentStreak: number;
    modulesCompleted: number;
  };
  upcoming: { id: number; title: string; starts_at: string; room: string | null; group_name: string }[];
  recentXp: { amount: number; reason: string; created_at: string }[];
  xpSeries: { date: string; xp: number }[];
  recentAttendance: { status: string; starts_at: string; group_name: string }[];
  feedback: { feedback: string; score: number | null; reviewed_at: string; assignment_title: string; teacher: string | null }[];
  achievements: { id: number; name: string; rarity: string; awarded_at: string }[];
  achievementsTotal: number;
  assignments: { id: number; title: string; due_at: string | null; submission_status: string | null }[];
  groupProgress: { groupId: number; courseId: number | null; name: string; course: string | null; progress: number; attendanceRate: number }[];
}

export interface ParentDashData {
  timezone: string;
  children: ParentChildDash[];
}

export function ParentDashboardView({ d }: { d: ParentDashData }) {
  const [idx, setIdx] = useState(0);
  if (d.children.length === 0) {
    return (
      <Card className="card-pad">
        <EmptyState title="Дети ещё не привязаны" text="Обратитесь к администратору центра, чтобы привязать профиль ученика к вашей учётной записи." />
      </Card>
    );
  }
  const c = d.children[Math.min(idx, d.children.length - 1)];
  const lvlObj = typeof c.level.level === "object" && c.level.level !== null ? c.level.level : { level: c.level.level, name: c.level.name ?? "" };
  const lvlNum = Number(lvlObj.level ?? 1);
  const lvlName = String(lvlObj.name ?? c.level.name ?? "");
  const progressPct = Number(c.level.progress ?? c.level.progressPercent ?? 0);
  const xpToNext = Number(c.level.xpToNext ?? c.level.xpToNextLevel ?? 0);
  const attRate = Number(c.stats.attendanceRate ?? c.stats.attendanceRatePercent ?? 0);
  const totalSess = Number(c.stats.attendanceTotal ?? c.stats.totalSessions ?? 0);

  return (
    <div className="space-y-6">
      {d.children.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {d.children.map((ch, i) => (
            <button
              key={ch.studentId}
              type="button"
              onClick={() => setIdx(i)}
              className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                i === idx ? "border-primary bg-primary/15 text-ink" : "border-border bg-surface text-muted hover:text-ink"
              }`}
            >
              {ch.name}
            </button>
          ))}
        </div>
      )}

      <SpotlightCard className="card-pad border-primary/30">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProgressRing value={attRate} size={78} stroke={7} sub="посещ." />
            <div>
              <LevelPill level={lvlNum} name={lvlName} xp={c.level.xp} />
              <h2 className="mt-2 font-display text-xl font-semibold sm:text-2xl">{c.name}</h2>
              <p className="text-xs text-ink-2">До следующего уровня: <span className="kpi-num text-ink">{xpToNext} XP</span></p>
            </div>
          </div>
          <div className="w-full max-w-xs space-y-1.5">
            <div className="flex justify-between text-xs text-muted">
              <span>Прогресс уровня</span>
              <span className="kpi-num text-ink">{progressPct}%</span>
            </div>
            <ProgressBar value={progressPct} tone="primary" />
          </div>
        </div>
      </SpotlightCard>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem><StatCard label="Посещаемость" value={`${attRate}%`} hint={`${c.stats.attended} из ${totalSess}`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" /></StaggerItem>
        <StaggerItem><StatCard label="Опыт" value={<AnimatedNumber value={c.level.xp} suffix=" XP" />} hint={`Серия: ${c.stats.currentStreak}`} icon={<Sparkles className="h-5 w-5" />} tone="primary" /></StaggerItem>
        <StaggerItem><StatCard label="Достижения" value={<AnimatedNumber value={c.achievementsTotal} />} hint={`Модулей: ${c.stats.modulesCompleted}`} icon={<Award className="h-5 w-5" />} tone="warning" /></StaggerItem>
        <StaggerItem><StatCard label="Несданные задания" value={<AnimatedNumber value={c.assignments.length} />} icon={<CalendarDays className="h-5 w-5" />} tone={c.assignments.length > 0 ? "accent" : "success"} /></StaggerItem>
      </StaggerGrid>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-7">
          <SectionTitle title="Динамика активности (XP)" sub="По дням" />
          {c.xpSeries.some((x) => x.xp > 0) ? (
            <XpTrendChart data={c.xpSeries} />
          ) : (
            <EmptyState title="Начислений XP за период не было" />
          )}
        </Card>

        <Card className="card-pad lg:col-span-5">
          <SectionTitle title="Недавняя посещаемость" action={<Link href="/attendance" className="text-xs text-accent hover:underline">Журнал</Link>} />
          {c.recentAttendance.length === 0 ? (
            <EmptyState title="Отметок пока нет" />
          ) : (
            <div className="space-y-2">
              {c.recentAttendance.map((a, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-border/70 bg-elevated/35 px-3 py-2 text-xs">
                  <div>
                    <div className="font-medium text-ink">{a.group_name}</div>
                    <div className="text-[11px] text-muted">{fmtDateTime(a.starts_at, d.timezone)}</div>
                  </div>
                  <AttendanceBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="card-pad">
          <SectionTitle title="Ближайшие занятия" action={<Link href="/schedule" className="text-xs text-accent hover:underline">Все</Link>} />
          {c.upcoming.length === 0 ? (
            <EmptyState title="Занятий не запланировано" />
          ) : (
            <div className="space-y-2">
              {c.upcoming.map((u) => (
                <div key={u.id} className="rounded-xl border border-border/70 bg-elevated/35 p-3 text-xs">
                  <div className="font-semibold text-ink">{u.title}</div>
                  <div className="mt-1 text-muted">{u.group_name} · {fmtTime(u.starts_at, d.timezone)}{u.room ? ` · каб. ${u.room}` : ""}</div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title="Обратная связь преподавателей" />
          {c.feedback.length === 0 ? (
            <EmptyState icon={<MessageSquare className="h-5 w-5" />} title="Комментариев пока нет" />
          ) : (
            <div className="space-y-2.5">
              {c.feedback.map((f, i) => (
                <div key={i} className="rounded-xl border border-border/70 bg-elevated/35 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{f.assignment_title}</span>
                    {f.score !== null && <Badge tone="success">{f.score}/100</Badge>}
                  </div>
                  <p className="mt-1 text-muted">{f.feedback}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title="Прогресс по курсам и награды" />
          <div className="space-y-3">
            {c.groupProgress.map((g) => (
              <div key={g.groupId} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">{g.course || g.name}</span>
                  <span className="text-muted">{g.progress}%</span>
                </div>
                <ProgressBar value={g.progress} tone="accent" />
              </div>
            ))}
            {c.achievements.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {c.achievements.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1 rounded-lg border border-border bg-elevated/50 px-2 py-1 text-[11px]">
                    {a.name} <RarityBadge rarity={a.rarity} />
                  </span>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
