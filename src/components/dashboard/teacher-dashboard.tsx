"use client";

import React from "react";
import { useI18n } from "@/components/providers";
import Link from "next/link";
import { AlertTriangle, CalendarDays, ClipboardCheck, ClipboardList, GraduationCap, Users } from "lucide-react";
import { fmtTime } from "@/lib/client";
import { ActivityChart, GroupRateChart, SessionCompareChart } from "@/components/charts";
import { Badge, Card, EmptyState, ProgressBar, ProgressRing, SectionTitle, StatCard } from "@/components/ui";
import { AnimatedNumber, ScrollReveal, StaggerGrid, StaggerItem } from "@/components/motion";

export interface TeacherDashData {
  timezone: string;
  period: "week" | "month" | "year";
  groups: { id: number; name: string; capacity: number; course: string | null; course_color: string | null; members: number; branch: string | null }[];
  today: { id: number; title: string; starts_at: string; ends_at: string; room: string | null; group_name: string; group_id: number; session_id: number | null; marked: number; members: number }[];
  upcoming: { id: number; title: string; starts_at: string; room: string | null; group_name: string; group_id: number }[];
  pending: { id: number; student_name: string; assignment_title: string; submitted_at: string; assignment_id: number; group_name: string }[];
  counts: { groups: number; students: number; pending: number };
  attendanceDynamics: { date: string; present: number; late: number; absent: number }[];
  groupAttendance: { groupId: number; name: string; members: number; sessions: number; rate: number }[];
  assignmentResults: { id: number; title: string; group_name: string; submitted: number; reviewed: number; avg_score: number | null }[];
  atRiskStudents: { student_id: number; full_name: string; group_name: string; rate: number; absent: number; overdue_unsubmitted: number }[];
  sessionComparison: { id: number; label: string; group_name: string; present: number; late: number; absent: number }[];
  topicProgress: { groupId: number; groupName: string; course: string | null; modules: number; completed: number; percent: number }[];
}

export function TeacherDashboardView({
  d,
  filters,
  onFilterChange,
}: {
  d: TeacherDashData;
  filters: { period: "week" | "month" | "year"; groupId: string };
  onFilterChange: (patch: Partial<typeof filters>) => void;
}) {
  const { locale } = useI18n();
  return (
    <div className="space-y-6">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-bg-alt/70 p-1">
            {([["week", "Неделя"], ["month", "Месяц"], ["year", "Год"]] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => onFilterChange({ period: k })}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filters.period === k ? "bg-primary text-on-primary shadow-[0_6px_18px_-6px_rgb(var(--c-primary)/0.65)]" : "text-muted hover:text-ink"}`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {d.groups.length > 0 && (
            <select
              value={filters.groupId}
              onChange={(e) => onFilterChange({ groupId: e.target.value })}
              className="input w-auto min-w-[160px] py-1.5 text-xs"
            >
              <option value="">Все мои группы</option>
              {d.groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          )}
        </div>
      </Card>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem><StatCard label={locale === "kz" ? "Менің топтарым" : locale === "en" ? "My Groups" : "Мои группы"} value={<AnimatedNumber value={d.counts.groups} />} icon={<Users className="h-5 w-5" />} tone="primary" /></StaggerItem>
        <StaggerItem><StatCard label={locale === "kz" ? "Менің оқушыларым" : locale === "en" ? "My Students" : "Мои ученики"} value={<AnimatedNumber value={d.counts.students} />} icon={<GraduationCap className="h-5 w-5" />} tone="accent" /></StaggerItem>
        <StaggerItem><StatCard label={locale === "kz" ? "Тексеруді күтуде" : locale === "en" ? "Pending Review" : "Ждут проверки"} value={<AnimatedNumber value={d.counts.pending} />} icon={<ClipboardList className="h-5 w-5" />} tone={d.counts.pending > 0 ? "warning" : "success"} /></StaggerItem>
        <StaggerItem><StatCard label={locale === "kz" ? "Бүгінгі сабақтар" : locale === "en" ? "Classes Today" : "Занятий сегодня"} value={<AnimatedNumber value={d.today.length} />} icon={<CalendarDays className="h-5 w-5" />} tone="success" /></StaggerItem>
      </StaggerGrid>

      {/* Charts */}
      <ScrollReveal>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card variant="data" className="card-pad lg:col-span-7">
          <SectionTitle title="Динамика посещаемости моих групп" sub="По выбранному периоду" />
          {d.attendanceDynamics.some((a) => a.present + a.late + a.absent > 0) ? (
            <ActivityChart data={d.attendanceDynamics} />
          ) : (
            <EmptyState title="Нет данных посещаемости за период" />
          )}
        </Card>
        <Card variant="data" className="card-pad lg:col-span-5">
          <SectionTitle title="Посещаемость по группам" />
          {d.groupAttendance.length > 0 ? (
            <GroupRateChart data={d.groupAttendance} />
          ) : (
            <EmptyState title="Нет активных групп" />
          )}
        </Card>
      </div>
      </ScrollReveal>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-6">
          <SectionTitle title="Сравнение последних занятий" />
          {d.sessionComparison.length > 0 ? (
            <SessionCompareChart data={d.sessionComparison} />
          ) : (
            <EmptyState title="Проведённых занятий пока нет" />
          )}
        </Card>

        <Card className="card-pad lg:col-span-6">
          <SectionTitle
            title="Ученики, которым нужна помощь"
            sub="Низкая посещаемость, 2+ пропуска или просроченные задания"
          />
          {d.atRiskStudents.length === 0 ? (
            <EmptyState title="Все ученики в норме" text="Критичных пропусков и просрочек по вашим группам не обнаружено." />
          ) : (
            <div className="space-y-2.5">
              {d.atRiskStudents.map((s) => (
                <Link
                  key={`${s.student_id}-${s.group_name}`}
                  href={`/students/${s.student_id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/5 p-3 transition-colors hover:border-warning/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <AlertTriangle className="h-3.5 w-3.5 text-warning" /> {s.full_name}
                    </div>
                    <div className="text-xs text-muted">{s.group_name} · пропусков: {s.absent} · просрочено ДЗ: {s.overdue_unsubmitted}</div>
                  </div>
                  <Badge tone={s.rate < 65 ? "danger" : "warning"}>{s.rate}%</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Operational blocks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-5">
          <SectionTitle title="На проверке" action={<Link href="/assignments" className="text-xs text-accent hover:underline">Все задания →</Link>} />
          {d.pending.length === 0 ? (
            <EmptyState title="Очередь проверки пуста" />
          ) : (
            <div className="space-y-2.5">
              {d.pending.map((p) => (
                <Link key={p.id} href={`/assignments?open=${p.assignment_id}`} className="flex items-center justify-between rounded-xl border border-border/70 bg-elevated/40 p-3 hover:border-primary/40">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{p.student_name}</div>
                    <div className="truncate text-xs text-muted">{p.assignment_title} · {p.group_name}</div>
                  </div>
                  <Badge tone="warning">Проверить</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad lg:col-span-4">
          <SectionTitle title="Прогресс по темам" />
          {d.topicProgress.length === 0 ? (
            <EmptyState title="Курсы не привязаны" />
          ) : (
            <div className="space-y-3">
              {d.topicProgress.map((t) => (
                <div key={t.groupId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{t.groupName}</span>
                    <span className="text-muted">{t.percent}%</span>
                  </div>
                  <ProgressBar value={t.percent} tone="accent" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad lg:col-span-3">
          <SectionTitle title="Сегодня в журнале" action={<Link href="/attendance" className="text-xs text-accent hover:underline">Журнал</Link>} />
          {d.today.length === 0 ? (
            <EmptyState title="Сегодня занятий нет" />
          ) : (
            <div className="space-y-2.5">
              {d.today.map((s) => (
                <Link key={s.id} href={`/attendance?scheduleId=${s.id}`} className="block rounded-xl border border-border/70 bg-elevated/40 p-3 hover:border-primary/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold">{s.group_name}</span>
                    <Badge tone={s.marked >= s.members && s.members > 0 ? "success" : "primary"}>{fmtTime(s.starts_at, d.timezone)}</Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                    <ClipboardCheck className="h-3 w-3" /> Отмечено {s.marked}/{s.members}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
