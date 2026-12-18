"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FolderKanban,
  GraduationCap,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { useApi } from "@/lib/hooks";
import { fmtDateTime, fmtNum, fmtRelative, fmtTime, fmtDayMonth, RARITY } from "@/lib/client";
import { ActivityChart, LevelDistributionChart } from "@/components/charts";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  LevelPill,
  PageHeader,
  PageLoader,
  ProgressBar,
  RarityBadge,
  SectionTitle,
  StatCard,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ACTION_LABELS: Record<string, string> = {
  "attendance.update": "изменил(а) отметку посещаемости",
  "attendance.correct": "исправил(а) отметку после завершения занятия",
  "attendance.complete": "завершил(а) занятие",
  "xp.award": "начислил(а) XP",
  "xp.revoke": "отменил(а) начисление XP",
  "student.create": "добавил(а) ученика",
  "student.update": "обновил(а) профиль ученика",
  "student.archive": "архивировал(а) ученика",
  "teacher.create": "добавил(а) преподавателя",
  "group.create": "создал(а) группу",
  "group.add_member": "добавил(а) ученика в группу",
  "group.remove_member": "исключил(а) ученика из группы",
  "schedule.create": "создал(а) занятие",
  "schedule.cancel": "отменил(а) занятие",
  "schedule.reschedule": "перенёс(да) занятие",
  "assignment.create": "создал(а) задание",
  "assignment.update": "обновил(а) задание",
  "submission.review": "проверил(а) решение",
  "portfolio.moderate": "проверил(а) публикацию портфолио",
  "settings.update": "изменил(а) настройки центра",
  "report.export": "выгрузил(а) отчёт",
  "course.create": "создал(а) курс",
  "user.create": "создал(а) пользователя",
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Доброй ночи";
  if (h < 12) return "Доброе утро";
  if (h < 18) return "Добрый день";
  return "Добрый вечер";
}

function StudentAvatar({ name, studentId }: { name: string; studentId?: number }) {
  const colors = ["#7867FF", "#36C8E8", "#35C98A", "#F5B942", "#A78BFA", "#F472B6"];
  return <Avatar name={name} color={colors[(studentId ?? name.length) % colors.length]} size={38} />;
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useApi<any>("/api/dashboard");

  if (loading && !data) return <PageLoader label="Собираем данные дашборда…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  if (data.role === "ADMIN" || data.role === "SUPER_ADMIN") return <AdminView d={data} reload={reload} />;
  if (data.role === "TEACHER") return <TeacherView d={data} />;
  if (data.role === "STUDENT") return <StudentView d={data} />;
  return <ParentView d={data} />;
}

// ── Admin ────────────────────────────────────────────────────────────────────

function AdminView({ d, reload }: { d: any; reload: () => void }) {
  const t = d.totals;
  const a = d.attendance;
  const today = d.today;
  const todaySum = today.PRESENT + today.LATE + today.ABSENT + today.EXCUSED;
  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Центр управления"
        title={`${greeting()}! Вот что происходит в центре`}
        sub="Ключевые показатели посещаемости, успеваемости и активности. Данные обновляются в реальном времени."
        actions={
          <>
            <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={reload}>
              Обновить
            </Button>
            <Link href="/reports" className="btn-primary">
              <TrendingUp className="h-4 w-4" /> Открыть отчёты
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Учеников в центре" value={fmtNum(t.students)} hint={`+${d.newRegistrations} за 30 дней`} icon={<GraduationCap className="h-5 w-5" />} tone="primary" />
        <StatCard label="Активных групп" value={fmtNum(t.groups)} hint={`${t.activeCourses} опубликованных курсов`} icon={<Users className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Посещаемость" value={`${a.rate}%`} hint={`${fmtNum(a.present + a.late)} из ${fmtNum(a.total)} отметок`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Преподавателей" value={fmtNum(t.teachers)} hint={`${fmtNum(d.progress.achievementsAwarded)} достижений выдано`} icon={<BookOpen className="h-5 w-5" />} tone="accent" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle title="Активность за 14 дней" sub="Присутствия, опоздания и пропуски по дням" action={<Badge tone="muted">14 дней</Badge>} />
          {d.activity.every((x: any) => x.present + x.late + x.absent === 0) ? (
            <EmptyState icon={<Activity className="h-5 w-5" />} title="Пока нет отмеченных занятий" text="Как только преподаватели начнут отмечать посещаемость, здесь появится динамика." />
          ) : (
            <ActivityChart data={d.activity} />
          )}
        </Card>

        <Card>
          <SectionTitle title="Посещаемость сегодня" sub={today.sessions ? `${today.sessions} занятий по расписанию` : "Занятий на сегодня нет"} />
          <div className="rounded-2xl border border-line/12 bg-ink/[0.03] p-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs text-muted">Отмечено учеников</p>
                <p className="mt-1 font-display text-3xl font-bold">
                  {todaySum}
                  <span className="text-base font-medium text-muted"> / {today.expected || 0}</span>
                </p>
              </div>
              <span className="badge bg-primary/15 text-accent">{today.sessions} занятий</span>
            </div>
            <ProgressBar className="mt-3" value={today.expected ? Math.min(100, Math.round((todaySum / today.expected) * 100)) : 0} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {[
              { label: "Присутствуют", value: today.PRESENT, cls: "text-success bg-success/10" },
              { label: "Опоздали", value: today.LATE, cls: "text-warning bg-warning/10" },
              { label: "Отсутствуют", value: today.ABSENT, cls: "text-danger bg-danger/10" },
              { label: "Уважительная", value: today.EXCUSED, cls: "text-secondary bg-secondary/10" },
            ].map((s) => (
              <div key={s.label} className={cn("rounded-xl px-3 py-2.5", s.cls)}>
                <p className="font-display text-xl font-bold">{s.value}</p>
                <p className="text-[11px] opacity-80">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/attendance" className="btn-secondary btn-sm justify-center">
              <ClipboardCheck className="h-3.5 w-3.5" /> Журнал
            </Link>
            <Link href="/schedule" className="btn-secondary btn-sm justify-center">
              <CalendarDays className="h-3.5 w-3.5" /> Расписание
            </Link>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Распределение по уровням" sub={`Средний опыт: ${fmtNum(d.progress.avgXp)} XP · всего ${fmtNum(d.progress.totalXp)} XP`} />
          <LevelDistributionChart data={d.progress.byLevel} />
        </Card>
        <Card>
          <SectionTitle
            title="Ближайшие занятия"
            action={
              <Link href="/schedule" className="link inline-flex items-center gap-1 text-xs">
                Всё расписание <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Занятий не запланировано" text="Создайте занятие в разделе «Расписание»." />
          ) : (
            <div className="divide-line -mx-2">
              {d.upcoming.slice(0, 6).map((s: any) => (
                <div key={s.id} className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-ink/[0.03]">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl text-white" style={{ background: s.course_color || "#7867FF" }}>
                    <span className="text-[10px] font-medium uppercase opacity-85">{fmtDayMonth(s.starts_at, d.timezone)}</span>
                    <span className="text-xs font-bold leading-none">{fmtTime(s.starts_at, d.timezone)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="truncate text-xs text-muted">
                      {s.group_name}
                      {s.teacher ? ` · ${s.teacher}` : ""}
                      {s.room ? ` · каб. ${s.room}` : ""}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-xs text-muted sm:block">{fmtDateTime(s.starts_at, d.timezone)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle
            title="Последние действия"
            sub="Журнал аудита — кто и что изменил"
            action={
              <Link href="/users?tab=audit" className="link text-xs">
                Весь журнал
              </Link>
            }
          />
          {d.recentActions.length === 0 ? (
            <EmptyState icon={<Activity className="h-5 w-5" />} title="Пока нет записей" />
          ) : (
            <div className="space-y-1">
              {d.recentActions.slice(0, 8).map((log: any) => (
                <div key={log.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-ink/[0.03]">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-accent">
                    <Activity className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      <span className="font-medium">{log.actor_name || "Система"}</span>{" "}
                      <span className="text-muted">{ACTION_LABELS[log.action] ?? log.action}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">{fmtRelative(log.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <SectionTitle
            title="Новые пользователи"
            sub="Регистрации за последнее время"
            action={
              <Link href="/students" className="link text-xs">
                Все ученики
              </Link>
            }
          />
          {d.recentRegistrations.length === 0 ? (
            <EmptyState icon={<UserPlus className="h-5 w-5" />} title="Нет пользователей" />
          ) : (
            <div className="space-y-1">
              {d.recentRegistrations.map((u: any) => (
                <div key={u.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-ink/[0.03]">
                  <StudentAvatar name={u.full_name} studentId={u.id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.full_name}</p>
                    <p className="text-[11px] text-muted">{fmtRelative(u.created_at)}</p>
                  </div>
                  <Badge tone={u.role === "STUDENT" ? "primary" : u.role === "TEACHER" ? "accent" : u.role === "PARENT" ? "warning" : "secondary"}>
                    {u.role === "STUDENT" ? "Ученик" : u.role === "TEACHER" ? "Преподаватель" : u.role === "PARENT" ? "Родитель" : "Администратор"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ── Teacher ──────────────────────────────────────────────────────────────────

function TeacherView({ d }: { d: any }) {
  const c = d.counts;
  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Кабинет преподавателя"
        title={`${greeting()}! Ваши группы и занятия`}
        sub="Отмечайте посещаемость, проверяйте задания и следите за прогрессом учеников."
        actions={
          <>
            <Link href="/assignments" className="btn-secondary">
              <ClipboardList className="h-4 w-4" /> Задания
            </Link>
            <Link href="/attendance" className="btn-primary">
              <ClipboardCheck className="h-4 w-4" /> Открыть журнал
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Мои группы" value={c.groups} hint="активные группы" icon={<Users className="h-5 w-5" />} tone="primary" />
        <StatCard label="Мои ученики" value={c.students} hint="уникальных учеников" icon={<GraduationCap className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Занятий сегодня" value={d.today.length} hint={d.today.length ? `первое в ${fmtTime(d.today[0].starts_at, d.timezone)}` : "на сегодня занятий нет"} icon={<CalendarDays className="h-5 w-5" />} tone="accent" />
        <StatCard label="Ждут проверки" value={c.pending} hint="сданных решений" icon={<ClipboardList className="h-5 w-5" />} tone={c.pending ? "warning" : "success"} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle title="Занятия сегодня" sub={`Часовой пояс центра: ${d.timezone}`} action={<Badge tone="muted">{d.today.length} занятий</Badge>} />
          {d.today.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Сегодня занятий нет" text="Проверьте ближайшие занятия в расписании или создайте новое." action={<Link href="/schedule" className="btn-secondary btn-sm">Открыть расписание</Link>} />
          ) : (
            <div className="space-y-3">
              {d.today.map((s: any) => {
                const done = s.session_id != null;
                const completed = s.session_status === "COMPLETED";
                return (
                  <div key={s.id} className="flex flex-col gap-3 rounded-2xl border border-line/12 bg-ink/[0.025] p-4 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary/15 text-accent">
                      <span className="text-sm font-bold leading-none">{fmtTime(s.starts_at, d.timezone)}</span>
                      <span className="mt-1 text-[10px] text-muted">{fmtTime(s.ends_at, d.timezone)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{s.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {s.group_name}
                        {s.room ? ` · каб. ${s.room}` : ""} · {s.members} учеников
                      </p>
                      {done && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                          <Badge tone={completed ? "success" : "warning"}>{completed ? "Занятие завершено" : "Журнал открыт"}</Badge>
                          <span className="text-muted">
                            Отмечено {s.marked}/{s.members}: присутствуют {s.present}, отсутствуют {s.absent}
                          </span>
                        </div>
                      )}
                    </div>
                    {done ? (
                      <Link href={`/attendance?session=${s.session_id}`} className={cn("btn-sm justify-center", completed ? "btn-secondary" : "btn-primary")}>
                        {completed ? "Открыть журнал" : "Продолжить отметку"} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <Link href={`/attendance?scheduleId=${s.id}`} className="btn-primary btn-sm justify-center">
                        Начать занятие <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <SectionTitle
              title="Ждут проверки"
              action={
                <Link href="/assignments" className="link text-xs">
                  Все задания
                </Link>
              }
            />
            {d.pending.length === 0 ? (
              <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="Всё проверено!" text="Новых решений на проверку нет." className="py-8" />
            ) : (
              <div className="space-y-2">
                {d.pending.map((p: any) => (
                  <Link key={p.id} href={`/assignments?assignment=${p.assignment_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-ink/[0.04]">
                    <StudentAvatar name={p.student_name} studentId={p.id} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.student_name}</p>
                      <p className="truncate text-xs text-muted">{p.assignment_title}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">{fmtRelative(p.submitted_at)}</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle title="Ближайшие занятия" />
            {d.upcoming.length === 0 ? (
              <p className="py-4 text-sm text-muted">Занятий не запланировано.</p>
            ) : (
              <div className="space-y-2.5">
                {d.upcoming.map((s: any) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="h-9 w-1 rounded-full" style={{ background: s.course_color || "#7867FF" }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.group_name}</p>
                      <p className="truncate text-xs text-muted">{fmtDateTime(s.starts_at, d.timezone)}{s.room ? ` · каб. ${s.room}` : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="mt-5">
        <SectionTitle title="Мои группы" action={<Link href="/groups" className="link text-xs">Подробнее о группах</Link>} />
        {d.groups.length === 0 ? (
          <Card>
            <EmptyState icon={<Users className="h-5 w-5" />} title="Групп пока нет" text="Администратор ещё не назначил вам группы." />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {d.groups.map((g: any) => (
              <Link key={g.id} href={`/groups/${g.id}`} className="card card-hover card-pad block">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: g.course_color || "#7867FF" }}>
                    <Users className="h-5 w-5" />
                  </span>
                  <Badge tone={g.members >= g.capacity ? "warning" : "muted"}>
                    {g.members}/{g.capacity}
                  </Badge>
                </div>
                <p className="mt-4 font-display text-base font-semibold">{g.name}</p>
                <p className="mt-1 truncate text-xs text-muted">{g.course || "Курс не назначен"}{g.branch ? ` · ${g.branch}` : ""}</p>
                <ProgressBar className="mt-4" value={g.capacity ? Math.min(100, Math.round((g.members / g.capacity) * 100)) : 0} />
                <p className="mt-1.5 text-[11px] text-muted">Заполненность группы</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Student ──────────────────────────────────────────────────────────────────

function StudentView({ d }: { d: any }) {
  const lvl = d.level;
  const s = d.stats;
  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Личный кабинет ученика"
        title={`${greeting()}! Твой прогресс`}
        sub="Продолжай учиться, зарабатывай XP, открывай достижения и собирай портфолио проектов."
        actions={
          <>
            <Link href="/ai" className="btn-secondary">
              <Sparkles className="h-4 w-4" /> Спросить AI
            </Link>
            <Link href="/assignments" className="btn-primary">
              <ClipboardList className="h-4 w-4" /> Мои задания
            </Link>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="relative overflow-hidden bg-gradient-to-br from-primary/20 via-transparent to-secondary/10 xl:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg viewBox="0 0 120 120" className="h-28 w-28 -rotate-90">
                <circle cx="60" cy="60" r="50" fill="none" stroke="rgb(var(--c-line) / 0.16)" strokeWidth="10" />
                <circle cx="60" cy="60" r="50" fill="none" stroke="url(#xpGrad)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${lvl.progress * 3.1416} 314.16`} />
                <defs>
                  <linearGradient id="xpGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#7867FF" />
                    <stop offset="100%" stopColor="#36C8E8" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-3xl font-extrabold leading-none">{lvl.level.level}</span>
                <span className="mt-1 text-[10px] uppercase tracking-wider text-muted">уровень</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-2xl font-bold">{lvl.level.name}</span>
                <Badge tone="primary">
                  <Star className="h-3 w-3" /> {fmtNum(lvl.xp)} XP
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted">
                {lvl.next ? (
                  <>
                    До уровня <span className="font-medium text-ink">{lvl.next.level} «{lvl.next.name}»</span> осталось <span className="font-medium text-ink">{fmtNum(lvl.xpToNext)} XP</span>
                  </>
                ) : (
                  "Вы достигли максимального уровня — невероятный результат!"
                )}
              </p>
              <ProgressBar className="mt-4 h-2.5" value={lvl.progress} tone="primary" />
              <div className="mt-2 flex justify-between text-[11px] text-muted">
                <span>{fmtNum(lvl.xpIntoLevel)} XP в уровне</span>
                <span>{lvl.next ? `${lvl.progress}% · всего ${fmtNum(lvl.xpForNext)} XP` : "Максимум"}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/leaderboard" className="btn-secondary btn-sm">
                  <Trophy className="h-3.5 w-3.5" /> Рейтинг
                </Link>
                {d.portfolio ? (
                  <Link href="/portfolio" className="btn-secondary btn-sm">
                    <FolderKanban className="h-3.5 w-3.5" /> Портфолио {d.portfolio.is_public === 1 ? "· опубликовано" : d.portfolio.is_public === 2 ? "· на модерации" : "· приватное"}
                  </Link>
                ) : (
                  <Link href="/portfolio" className="btn-secondary btn-sm">
                    <FolderKanban className="h-3.5 w-3.5" /> Создать портфолио
                  </Link>
                )}
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <StatCard label="Посещаемость" value={`${s.attendanceRate}%`} hint={`серия: ${s.currentStreak} занятий`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
          <StatCard label="Заданий проверено" value={`${s.assignmentsReviewed}/${s.assignmentsSubmitted}`} hint={`${s.modulesCompleted} модулей пройдено`} icon={<ClipboardList className="h-5 w-5" />} tone="secondary" />
          <StatCard label="Проектов" value={s.projects} hint="в портфолио" icon={<FolderKanban className="h-5 w-5" />} tone="accent" />
          <StatCard label="Достижений" value={`${d.achievementsTotal}`} hint="получено всего" icon={<Award className="h-5 w-5" />} tone="warning" />
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card>
          <SectionTitle
            title="Активные задания"
            sub="Сдай до дедлайна и получи XP"
            action={
              <Link href="/assignments" className="link text-xs">
                Все задания
              </Link>
            }
          />
          {d.assignments.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="Все задания выполнены!" text="Новых или возвращённых заданий нет." className="py-8" />
          ) : (
            <div className="space-y-2.5">
              {d.assignments.slice(0, 5).map((a: any) => {
                const overdue = a.due_at && new Date(a.due_at).getTime() < Date.now();
                return (
                  <Link key={a.id} href="/assignments" className="block rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5 transition-colors hover:border-primary/35">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium leading-snug">{a.title}</p>
                      <Badge tone="primary">+{a.xp_reward} XP</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">{a.group_name}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {a.due_at ? (
                        <span className={cn("inline-flex items-center gap-1", overdue ? "text-danger" : "text-muted")}>
                          <Clock className="h-3 w-3" /> до {fmtDateTime(a.due_at, d.timezone)}
                        </span>
                      ) : (
                        <span className="text-muted">без срока</span>
                      )}
                      {a.submission_status === "RETURNED" && <Badge tone="warning">Возвращено на доработку</Badge>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle
            title="Ближайшие занятия"
            action={
              <Link href="/schedule" className="link text-xs">
                Расписание
              </Link>
            }
          />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Занятий пока нет" className="py-8" />
          ) : (
            <div className="space-y-2">
              {d.upcoming.map((s: any) => (
                <div key={s.id} className="flex items-center gap-3 rounded-xl px-1 py-2">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl text-white" style={{ background: s.course_color || "#7867FF" }}>
                    <span className="text-[9px] font-medium uppercase opacity-85">{fmtDayMonth(s.starts_at, d.timezone)}</span>
                    <span className="text-xs font-bold leading-none">{fmtTime(s.starts_at, d.timezone)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="truncate text-xs text-muted">
                      {s.group_name}
                      {s.teacher ? ` · ${s.teacher}` : ""}
                      {s.room ? ` · каб. ${s.room}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle title="Мои достижения" action={<Link href="/achievements" className="link text-xs">Все достижения</Link>} />
          {d.achievements.length === 0 ? (
            <EmptyState icon={<Award className="h-5 w-5" />} title="Пока нет достижений" text="Посещай занятия, сдавай задания и завершай модули, чтобы открыть награды." className="py-8" />
          ) : (
            <div className="space-y-2">
              {d.achievements.slice(0, 5).map((a: any) => (
                <div key={a.id} className="flex items-center gap-3 rounded-xl border border-line/10 bg-ink/[0.025] p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                    <Award className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.name}</p>
                    <p className="truncate text-[11px] text-muted">{fmtDateTime(a.awarded_at, d.timezone)}</p>
                  </div>
                  <RarityBadge rarity={a.rarity} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Прогресс по курсам" sub="Пройденные модули и посещаемость по группам" />
          {d.groupProgress.length === 0 ? (
            <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Вы пока не записаны в группы" className="py-8" />
          ) : (
            <div className="space-y-4">
              {d.groupProgress.map((g: any) => (
                <div key={g.groupId} className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{g.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{g.course || "Курс"} {g.teacher ? `· ${g.teacher}` : ""}</p>
                    </div>
                    <Link href={`/courses/${g.courseId ?? ""}`} className="link text-xs">
                      <span className="inline-flex items-center gap-1">Курс <ArrowRight className="h-3.5 w-3.5" /></span>
                    </Link>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 flex justify-between text-[11px] text-muted">
                        <span>Модули: {g.modulesDone}/{g.modulesTotal}</span>
                        <span>{g.progress}%</span>
                      </div>
                      <ProgressBar value={g.progress} tone="primary" />
                    </div>
                    <div>
                      <div className="mb-1.5 flex justify-between text-[11px] text-muted">
                        <span>Посещаемость</span>
                        <span>{g.attendanceRate}%</span>
                      </div>
                      <ProgressBar value={g.attendanceRate} tone="success" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <SectionTitle title="Последние начисления XP" sub="Каждое начисление подтверждено записью в реестре" action={<Link href="/achievements?tab=xp" className="link text-xs">Реестр XP</Link>} />
          {d.recentXp.length === 0 ? (
            <EmptyState icon={<Star className="h-5 w-5" />} title="XP пока не начислялись" className="py-8" />
          ) : (
            <div className="divide-line">
              {d.recentXp.map((x: any) => (
                <div key={x.id} className="flex items-center gap-3 py-3">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold", x.amount > 0 ? "bg-success/15 text-success" : "bg-danger/15 text-danger")}>
                    {x.amount > 0 ? "+" : ""}{x.amount}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{x.reason}</p>
                    <p className="text-[11px] text-muted">{fmtRelative(x.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ── Parent ───────────────────────────────────────────────────────────────────

function ParentView({ d }: { d: any }) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Кабинет родителя"
        title={`${greeting()}! Успеваемость и посещаемость детей`}
        sub="Только ваши дети: посещаемость, прогресс, задания, обратная связь преподавателей и уведомления."
        actions={
          <Link href="/telegram" className="btn-secondary">
            <Send className="h-4 w-4" /> Подключить Telegram
          </Link>
        }
      />
      {d.children.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="h-5 w-5" />} title="Дети пока не привязаны" text="Обратитесь к администратору центра, чтобы привязать аккаунт родителя к ученику." />
        </Card>
      ) : (
        <div className="space-y-6">
          {d.children.map((c: any) => {
            const lvl = c.level;
            const s = c.stats;
            return (
              <Card key={c.studentId} className="overflow-hidden">
                <div className="flex flex-col gap-4 border-b border-line/10 pb-5 sm:flex-row sm:items-center">
                  <StudentAvatar name={c.name} studentId={c.studentId} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-bold">{c.name}</h2>
                      <LevelPill level={lvl.level.level} name={lvl.level.name} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {fmtNum(lvl.xp)} XP {lvl.next ? `· до следующего уровня ${fmtNum(lvl.xpToNext)} XP` : "· максимальный уровень"}
                    </p>
                    <ProgressBar className="mt-2.5 max-w-md" value={lvl.progress} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/students/${c.studentId}`} className="btn-secondary btn-sm">
                      Подробный профиль <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link href={`/portfolio?studentId=${c.studentId}`} className="btn-secondary btn-sm">
                      <FolderKanban className="h-3.5 w-3.5" /> Портфолио
                    </Link>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Посещаемость</p>
                      <ClipboardCheck className="h-4 w-4 text-success" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold">{s.attendanceRate}%</p>
                    <p className="mt-1 text-[11px] text-muted">пропусков: {s.absent} · опозданий: {s.late} · уважит.: {s.excused}</p>
                  </div>
                  <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Задания</p>
                      <ClipboardList className="h-4 w-4 text-secondary" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold">{s.assignmentsReviewed}<span className="text-base font-medium text-muted"> / {s.assignmentsSubmitted}</span></p>
                    <p className="mt-1 text-[11px] text-muted">проверено преподавателем</p>
                  </div>
                  <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Достижения</p>
                      <Award className="h-4 w-4 text-warning" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold">{c.achievementsTotal}</p>
                    <p className="mt-1 truncate text-[11px] text-muted">{c.achievements.map((a: any) => a.name).join(", ") || "пока нет"}</p>
                  </div>
                  <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Модулей пройдено</p>
                      <BookOpen className="h-4 w-4 text-accent" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold">{s.modulesCompleted}</p>
                    <p className="mt-1 text-[11px] text-muted">проектов в портфолио: {s.projects}</p>
                  </div>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-3">
                  <div>
                    <SectionTitle title="Последние отметки" action={<Link href={`/attendance?studentId=${c.studentId}`} className="link text-xs">Все</Link>} />
                    {c.recentAttendance.length === 0 ? (
                      <p className="py-4 text-sm text-muted">Записей пока нет.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {c.recentAttendance.map((r: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-ink/[0.03]">
                            <div className="min-w-0">
                              <p className="truncate text-sm">{fmtDateTime(r.starts_at, d.timezone)}</p>
                              <p className="truncate text-[11px] text-muted">{r.group_name}</p>
                            </div>
                            <Badge tone={r.status === "PRESENT" ? "success" : r.status === "LATE" ? "warning" : r.status === "ABSENT" ? "danger" : "info"}>
                              {r.status === "PRESENT" ? "Присутствовал" : r.status === "LATE" ? "Опоздал" : r.status === "ABSENT" ? "Пропуск" : "Уважительная"}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <SectionTitle title="Ближайшие занятия" action={<Link href="/schedule" className="link text-xs">Расписание</Link>} />
                    {c.upcoming.length === 0 ? (
                      <p className="py-4 text-sm text-muted">Занятий не запланировано.</p>
                    ) : (
                      <div className="space-y-2">
                        {c.upcoming.map((u: any) => (
                          <div key={u.id} className="rounded-xl border border-line/10 bg-ink/[0.025] px-3 py-2.5">
                            <p className="text-sm font-medium">{u.title}</p>
                            <p className="mt-0.5 text-[11px] text-muted">{fmtDateTime(u.starts_at, d.timezone)} · {u.group_name}{u.room ? ` · каб. ${u.room}` : ""}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <SectionTitle title="Обратная связь и задания" action={<Link href="/assignments" className="link text-xs">Задания</Link>} />
                    {c.feedback.length === 0 && c.assignments.length === 0 ? (
                      <p className="py-4 text-sm text-muted">Комментариев и активных заданий нет.</p>
                    ) : (
                      <div className="space-y-2">
                        {c.feedback.slice(0, 2).map((f: any, i: number) => (
                          <div key={`f${i}`} className="rounded-xl border border-success/20 bg-success/[0.06] px-3 py-2.5">
                            <p className="text-xs font-medium">«{f.assignment_title}» · {f.score ?? "—"}/100</p>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">{f.feedback}</p>
                          </div>
                        ))}
                        {c.assignments.slice(0, 3).map((a: any) => (
                          <div key={`a${a.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line/10 bg-ink/[0.025] px-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium">{a.title}</p>
                              <p className="text-[11px] text-muted">до {fmtDateTime(a.due_at, d.timezone)}</p>
                            </div>
                            <Badge tone={a.submission_status === "SUBMITTED" ? "secondary" : a.submission_status === "RETURNED" ? "warning" : "danger"}>
                              {a.submission_status === "SUBMITTED" ? "Сдано" : a.submission_status === "RETURNED" ? "На доработке" : "Не сдано"}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
