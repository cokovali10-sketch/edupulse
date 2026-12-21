"use client";

import React from "react";
import { useI18n } from "@/components/providers";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Award, BookOpen, Building2, CalendarDays, ClipboardCheck, GraduationCap, Sparkles, TrendingUp, Users } from "lucide-react";
import { fmtTime, initials, ROLE_RU } from "@/lib/client";
import { ActivityChart, LevelDistributionChart, StatusDonutChart, XpTrendChart } from "@/components/charts";
import { AnimatedNumber, ScrollReveal, StaggerGrid, StaggerItem } from "@/components/motion";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";
import { ActivityHeatmap, Avatar, Badge, Card, EmptyState, ProgressBar, ProgressRing, SectionTitle, StatCard } from "@/components/ui";

export interface AdminDashData {
  timezone: string;
  period: "week" | "month" | "year";
  totals: { students: number; teachers: number; groups: number; activeCourses: number };
  today: { PRESENT: number; LATE: number; ABSENT: number; EXCUSED: number; marked: number; sessions: number; expected: number };
  attendance: { total: number; attended: number; present: number; absent: number; late: number; excused: number; rate: number };
  periodCompare?: {
    attendanceRate: { current: number; previous: number; delta: number };
    sessions: { current: number; previous: number; delta: number };
    xpAwarded: { current: number; previous: number; delta: number };
    newStudents: { current: number; previous: number; delta: number };
  };
  absenceBreakdown?: { key: string; label: string; value: number }[];
  groupDistribution?: { id: number; name: string; capacity: number; members: number; course: string | null }[];
  coursePopularity?: { id: number; title: string; color: string; groups: number; students: number }[];
  teacherActivity?: { id: number; name: string; groups: number; sessions: number; reviewed: number }[];
  branchStats?: { id: number; name: string; students: number; groups: number; attendanceRate: number }[];
  assignmentPerf?: { total: number; submitted: number; reviewed: number; avgScore: number | null };
  newRegistrations: number;
  recentRegistrations: { id: number; full_name: string; role: string; created_at: string }[];
  recentActions: { id: number; actor_name: string | null; action: string; entity_type: string | null; entity_id: string | null; created_at: string }[];
  activity: { date: string; sessions: number; present: number; absent: number; late: number; xp?: number }[];
  progress: { byLevel: { level: number; name: string; students: number }[]; avgXp: number; achievementsAwarded: number; totalXp: number };
  upcoming: { id: number; title: string; starts_at: string; ends_at: string; room: string | null; group_name: string; teacher: string | null; course_color: string | null; course: string | null }[];
  filtersMeta?: { branches: { id: number; name: string }[]; teachers: { id: number; name: string }[]; groups: { id: number; name: string }[] };
}

function DeltaPill({ delta, suffix = "" }: { delta?: number; suffix?: string }) {
  if (delta === undefined) return null;
  if (delta === 0) return <span className="text-[11px] text-muted">без изменений</span>;
  const up = delta > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? "text-success" : "text-danger"}`}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? `+${delta}` : delta}
      {suffix} к пред. периоду
    </span>
  );
}

export function AdminDashboardView({
  d,
  filters,
  onFilterChange,
}: {
  d: AdminDashData;
  filters: { period: "week" | "month" | "year"; branchId: string; teacherId: string; groupId: string };
  onFilterChange: (patch: Partial<typeof filters>) => void;
}) {
  const { locale } = useI18n();
  const periodLabel = filters.period === "week" ? "7 дней" : filters.period === "year" ? "12 месяцев" : "30 дней";

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-bg-alt/70 p-1">
            {(
              [
                ["week", "Неделя"],
                ["month", "Месяц"],
                ["year", "Год"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => onFilterChange({ period: k })}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filters.period === k ? "bg-primary text-white" : "text-muted hover:text-ink"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {d.filtersMeta && d.filtersMeta.branches.length > 0 && (
              <select
                value={filters.branchId}
                onChange={(e) => onFilterChange({ branchId: e.target.value })}
                className="input w-auto min-w-[140px] py-1.5 text-xs"
                aria-label="Фильтр по филиалу"
              >
                <option value="">Все филиалы</option>
                {d.filtersMeta.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            {d.filtersMeta && d.filtersMeta.teachers.length > 0 && (
              <select
                value={filters.teacherId}
                onChange={(e) => onFilterChange({ teacherId: e.target.value })}
                className="input w-auto min-w-[150px] py-1.5 text-xs"
                aria-label="Фильтр по преподавателю"
              >
                <option value="">Все преподаватели</option>
                {d.filtersMeta.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
            {d.filtersMeta && d.filtersMeta.groups.length > 0 && (
              <select
                value={filters.groupId}
                onChange={(e) => onFilterChange({ groupId: e.target.value })}
                className="input w-auto min-w-[140px] py-1.5 text-xs"
                aria-label="Фильтр по группе"
              >
                <option value="">Все группы</option>
                {d.filtersMeta.groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </Card>

      {/* Top KPIs */}
      <StaggerGrid className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <StatCard
            label={locale === "kz" ? "Белсенді оқушылар" : locale === "en" ? "Active Students" : "Активные ученики"}
            value={<AnimatedNumber value={d.totals.students} />}
            hint={<DeltaPill delta={d.periodCompare?.newStudents.delta} />}
            icon={<GraduationCap className="h-5 w-5" />}
            tone="primary"
          />
        </StaggerItem>
        <StaggerItem>
          <Card className="card-hover card-pad flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted">
                {locale === "kz" ? `Қатысу (${periodLabel})` : locale === "en" ? `Attendance (${periodLabel})` : `Посещаемость (${periodLabel})`}
              </p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight"><AnimatedNumber value={d.attendance.rate} suffix="%" /></p>
              <p className="mt-1.5 text-xs text-muted"><DeltaPill delta={d.periodCompare?.attendanceRate.delta} suffix="%" /></p>
            </div>
            <ProgressRing value={d.attendance.rate} size={74} stroke={7} />
          </Card>
        </StaggerItem>
        <StaggerItem>
          <StatCard
            label={locale === "kz" ? `Кезеңдегі XP (${periodLabel})` : locale === "en" ? `XP for period (${periodLabel})` : `XP за период (${periodLabel})`}
            value={<AnimatedNumber value={d.periodCompare?.xpAwarded.current ?? d.progress.totalXp} />}
            hint={<DeltaPill delta={d.periodCompare?.xpAwarded.delta} suffix=" XP" />}
            icon={<Sparkles className="h-5 w-5" />}
            tone="accent"
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            label={locale === "kz" ? "Топтар мен курстар" : locale === "en" ? "Groups & Courses" : "Группы и курсы"}
            value={`${d.totals.groups} / ${d.totals.activeCourses}`}
            hint={`Преподавателей: ${d.totals.teachers} · Занятий: ${d.periodCompare?.sessions.current ?? 0}`}
            icon={<Users className="h-5 w-5" />}
            tone="warning"
          />
        </StaggerItem>
      </StaggerGrid>

      {/* Spatial Neural Core + Activity Heatmap */}
      <ScrollReveal className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad flex flex-col justify-between overflow-hidden lg:col-span-4">
          <SectionTitle title="Neural Core" sub="Пульс центра в реальном времени" />
          <NeuralCoreDynamic size="sm" />
          <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-ink-2">
            <span>Активных групп: <strong className="text-ink">{d.totals.groups}</strong></span>
            <span className="text-primary font-semibold">{d.today.sessions} зан. сегодня</span>
          </div>
        </Card>
        <Card className="card-pad lg:col-span-8">
          <SectionTitle title="Календарь учебной активности" sub={`Интенсивность посещений по дням (${periodLabel})`} />
          {d.activity.length > 0 ? (
            <ActivityHeatmap data={d.activity.map((a) => ({ date: a.date, count: a.present + a.late }))} />
          ) : (
            <EmptyState title="Нет отметок за выбранный период" />
          )}
        </Card>
      </ScrollReveal>

      {/* Main charts row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-8">
          <SectionTitle
            title="Динамика посещаемости"
            sub={`За ${periodLabel} · часовой пояс ${d.timezone}`}
            action={<Link href="/reports" className="text-xs font-medium text-accent hover:underline">Подробный отчёт →</Link>}
          />
          {d.activity.some((a) => a.present + a.late + a.absent > 0) ? (
            <ActivityChart data={d.activity} />
          ) : (
            <EmptyState title="Нет отметок за выбранный период" text="Когда преподаватели отметят посещаемость в журнале, график обновится." />
          )}
        </Card>

        <Card className="card-pad lg:col-span-4">
          <SectionTitle title="Структура пропусков и опозданий" sub={`За ${periodLabel}`} />
          <StatusDonutChart data={d.absenceBreakdown ?? []} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/70 pt-3 text-center text-xs">
            <div>
              <div className="font-semibold text-success">{d.attendance.present}</div>
              <div className="text-[11px] text-muted">Присутств.</div>
            </div>
            <div>
              <div className="font-semibold text-warning">{d.attendance.late}</div>
              <div className="text-[11px] text-muted">Опоздания</div>
            </div>
            <div>
              <div className="font-semibold text-danger">{d.attendance.absent}</div>
              <div className="text-[11px] text-muted">Пропуски</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Secondary charts: XP & Levels + Assignments & Courses */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-6">
          <SectionTitle title="Динамика начисленного XP" sub={`За ${periodLabel}`} />
          {d.activity.some((a) => (a.xp ?? 0) > 0) ? (
            <XpTrendChart data={d.activity.map((a) => ({ date: a.date, xp: a.xp ?? 0 }))} />
          ) : (
            <EmptyState title="XP за период ещё не начислялся" />
          )}
        </Card>

        <Card className="card-pad lg:col-span-6">
          <SectionTitle
            title="Распределение учеников по уровням"
            sub={`Средний XP: ${d.progress.avgXp} · Наград выдано: ${d.progress.achievementsAwarded}`}
          />
          <LevelDistributionChart data={d.progress.byLevel} />
        </Card>
      </div>

      {/* Operational insights: Courses, Branches, Teachers, Assignments */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card className="card-pad">
          <SectionTitle title="Популярность курсов" action={<Link href="/courses" className="text-xs text-accent hover:underline">Курсы</Link>} />
          {d.coursePopularity && d.coursePopularity.length > 0 ? (
            <div className="space-y-3">
              {d.coursePopularity.map((c) => {
                const maxS = Math.max(1, ...d.coursePopularity!.map((x) => x.students));
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-ink">{c.title}</span>
                      <span className="shrink-0 text-muted">{c.students} учен. · {c.groups} гр.</span>
                    </div>
                    <ProgressBar value={Math.round((c.students / maxS) * 100)} tone="primary" />
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="Нет опубликованных курсов" />
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title="Активность преподавателей" action={<Link href="/teachers" className="text-xs text-accent hover:underline">Все</Link>} />
          {d.teacherActivity && d.teacherActivity.length > 0 ? (
            <div className="space-y-2.5">
              {d.teacherActivity.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-border/70 bg-elevated/40 px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">{t.name}</div>
                    <div className="text-[11px] text-muted">Групп: {t.groups}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="accent">{t.sessions} зан.</Badge>
                    <Badge tone="success">{t.reviewed} пров.</Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="Нет данных по преподавателям" />
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title="Филиалы и задания" sub="Статистика центров и успеваемость" />
          <div className="space-y-3">
            {d.branchStats && d.branchStats.length > 0 ? (
              d.branchStats.map((b) => (
                <div key={b.id} className="rounded-xl border border-border/70 bg-elevated/40 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      <Building2 className="h-3.5 w-3.5 text-accent" /> {b.name}
                    </span>
                    <Badge tone={b.attendanceRate >= 80 ? "success" : "warning"}>{b.attendanceRate}%</Badge>
                  </div>
                  <div className="mt-1 text-[11px] text-muted">Учеников: {b.students} · Групп: {b.groups}</div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted">Филиалы не настроены</p>
            )}
            {d.assignmentPerf && (
              <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-ink">
                  <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-primary" /> Успеваемость по заданиям</span>
                  <span>{d.assignmentPerf.avgScore !== null ? `${d.assignmentPerf.avgScore}/100` : "—"}</span>
                </div>
                <div className="mt-1 text-[11px] text-muted">
                  Заданий: {d.assignmentPerf.total} · Сдач: {d.assignmentPerf.submitted} · Проверено: {d.assignmentPerf.reviewed}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Upcoming + Audit + Registrations */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-5">
          <SectionTitle title="Ближайшие занятия" action={<Link href="/schedule" className="text-xs text-accent hover:underline">Расписание</Link>} />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Предстоящих занятий нет" />
          ) : (
            <div className="space-y-2.5">
              {d.upcoming.slice(0, 6).map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-elevated/35 p-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{u.title}</div>
                    <div className="truncate text-xs text-muted">{u.group_name}{u.teacher ? ` · ${u.teacher}` : ""}{u.room ? ` · каб. ${u.room}` : ""}</div>
                  </div>
                  <Badge tone="primary">{fmtTime(u.starts_at, d.timezone)}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad lg:col-span-4">
          <SectionTitle title="Журнал событий" />
          <div className="space-y-2.5">
            {d.recentActions.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-bg-alt/60 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-ink">{a.actor_name || "Система"}</span>
                  <span className="text-muted"> · {a.action}</span>
                </div>
                <span className="shrink-0 text-[11px] text-muted">{fmtTime(a.created_at, d.timezone)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="card-pad lg:col-span-3">
          <SectionTitle title="Новые участники" sub={`За 30 дней: ${d.newRegistrations}`} action={<Link href="/users" className="text-xs text-accent hover:underline">Все</Link>} />
          <div className="space-y-2.5">
            {d.recentRegistrations.slice(0, 5).map((u) => (
              <div key={u.id} className="flex items-center gap-2.5">
                <Avatar name={u.full_name} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{u.full_name}</div>
                  <div className="text-[11px] text-muted">{ROLE_RU[u.role] || u.role}</div>
                </div>
                <Badge tone="muted">{initials(u.full_name)}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
