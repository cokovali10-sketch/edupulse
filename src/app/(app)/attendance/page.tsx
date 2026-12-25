"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Info,
  Lock,
  Save,
  ShieldAlert,
  Users,
} from "lucide-react";
import { api, ATT_STATUS, errMsg, fmtDate, fmtDateTime, fmtTime, qs } from "@/lib/client";
import { ymdInTz } from "@/lib/tz";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import {
  AttendanceBadge,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  PageLoader,
  ProgressBar,
  Select,
  StatCard,
  TableSkeleton,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STATUSES = ["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const;

const STATUS_STYLE: Record<string, { on: string; idle: string }> = {
  PRESENT: { on: "border-success/60 bg-success/20 text-success", idle: "hover:border-success/40 hover:text-success" },
  LATE: { on: "border-warning/60 bg-warning/20 text-warning", idle: "hover:border-warning/40 hover:text-warning" },
  ABSENT: { on: "border-danger/60 bg-danger/20 text-danger", idle: "hover:border-danger/40 hover:text-danger" },
  EXCUSED: { on: "border-secondary/60 bg-secondary/20 text-secondary", idle: "hover:border-secondary/40 hover:text-secondary" },
};

export default function AttendancePage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем посещаемость…" />}>
      <AttendanceInner />
    </Suspense>
  );
}

function AttendanceInner() {
  const params = useSearchParams();
  const sessionParam = params.get("session");
  const scheduleParam = params.get("scheduleId");
  if (sessionParam || scheduleParam) return <JournalView sessionId={sessionParam ? Number(sessionParam) : null} scheduleId={scheduleParam ? Number(scheduleParam) : null} />;
  return <OverviewView />;
}

// ─────────────────────────────────────────────────────────────────────────────
// Journal (lesson session) view
// ─────────────────────────────────────────────────────────────────────────────

function JournalView({ sessionId, scheduleId }: { sessionId: number | null; scheduleId: number | null }) {
  const router = useRouter();
  const { locale } = useI18n();
  const toast = useToast();
  const { can } = useMe();
  const [detail, setDetail] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [marks, setMarks] = useState<Record<number, { status: string | null; note: string }>>({});
  const [initial, setInitial] = useState<Record<number, { status: string | null; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const loadedKeyRef = useRef<string | null>(null);

  const canMark = can("attendance.mark");
  const canCorrect = can("attendance.correct");

  const applyDetail = useCallback((d: any) => {
    setDetail(d);
    const m: Record<number, { status: string | null; note: string }> = {};
    for (const mem of d.members ?? []) m[mem.student_id] = { status: mem.status ?? null, note: mem.note ?? "" };
    setMarks(m);
    setInitial(JSON.parse(JSON.stringify(m)));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let d: any;
      if (sessionId) {
        d = await api.get(`/api/sessions/${sessionId}`);
      } else if (scheduleId) {
        if (!canMark) throw new Error("Открыть журнал занятия может только преподаватель группы или администратор");
        d = await api.post(`/api/sessions/start`, { scheduleId });
      }
      applyDetail(d);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [sessionId, scheduleId, canMark, applyDetail]);

  useEffect(() => {
    const key = `${sessionId ?? ""}:${scheduleId ?? ""}`;
    if (loadedKeyRef.current === key) return;
    loadedKeyRef.current = key;
    void load();
  }, [load, sessionId, scheduleId]);

  const session = detail?.session;
  const completed = session?.status === "COMPLETED";
  const readOnly = !canMark || (completed && !canCorrect);

  const dirtyMarks = useMemo(() => {
    if (!detail) return [];
    const out: { studentId: number; status: string; note: string | null }[] = [];
    for (const mem of (detail?.members ?? []) as any[]) {
      const cur = marks[mem.student_id];
      const ini = initial[mem.student_id];
      if (!cur || !cur.status) continue;
      if (ini && cur.status === ini.status && (cur.note ?? "") === (ini.note ?? "")) continue;
      out.push({ studentId: mem.student_id, status: cur.status, note: cur.note.trim() ? cur.note.trim() : null });
    }
    return out;
  }, [detail, marks, initial]);

  function setStatus(studentId: number, status: string) {
    setMarks((m) => ({ ...m, [studentId]: { status, note: m[studentId]?.note ?? "" } }));
  }
  function setNote(studentId: number, note: string) {
    setMarks((m) => ({ ...m, [studentId]: { status: m[studentId]?.status ?? null, note } }));
  }
  function markAllStatus(status: (typeof STATUSES)[number], onlyUnmarked = false) {
    const next: Record<number, { status: string | null; note: string }> = { ...marks };
    for (const mem of (detail?.members ?? []) as any[]) {
      if (onlyUnmarked && next[mem.student_id]?.status) continue;
      next[mem.student_id] = { status, note: next[mem.student_id]?.note ?? "" };
    }
    setMarks(next);
  }
  function resetMarks() {
    setMarks(JSON.parse(JSON.stringify(initial)));
  }

  async function save() {
    if (!session || dirtyMarks.length === 0) return;
    setSaving(true);
    try {
      const res = await api.post<any>(`/api/sessions/${session.id}/attendance`, { marks: dirtyMarks });
      applyDetail(res.detail);
      const xp = (res.results ?? []).reduce((a: number, r: any) => a + (r.xpAwarded ?? 0), 0);
      const corrections = (res.results ?? []).filter((r: any) => r.previous).length;
      toast.success(
        `Отметки сохранены${corrections ? ` (исправлений: ${corrections}, занесено в аудит)` : ""}${xp ? ` · начислено ${xp} XP` : ""}. Родители пропустивших получили уведомления.`,
      );
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  async function complete() {
    if (!session) return;
    setCompleting(true);
    try {
      const res = await api.post<any>(`/api/sessions/${session.id}/complete`, {});
      applyDetail(res.detail);
      setConfirmComplete(false);
      toast.success(res.already ? "Занятие уже завершено" : "Занятие завершено. Журнал закрыт для исправлений без специального права.");
    } catch (e) {
      toast.error(errMsg(e));
      setConfirmComplete(false);
    } finally {
      setCompleting(false);
    }
  }

  if (loading) return <PageLoader label="Открываем журнал занятия…" />;
  if (error) {
    return (
      <div className="animate-fade-up">
        <Link href="/attendance" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> К посещаемости
        </Link>
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }
  if (!session || !detail) return null;

  const unmarked = ((detail?.members ?? []) as any[]).filter((m) => !marks[m.student_id]?.status).length;
  const counts = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 } as Record<string, number>;
  for (const mem of detail.members as any[]) {
    const s = marks[mem.student_id]?.status;
    if (s) counts[s] = (counts[s] ?? 0) + 1;
  }

  return (
    <div className="animate-fade-up">
      <Link href="/attendance" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink no-print">
        <ArrowLeft className="h-4 w-4" /> Журнал посещаемости
      </Link>

      <Card className="relative mb-5 overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-25 blur-3xl" style={{ background: session.courseColor || "#7867FF" }} />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{session.topic || session.course || "Занятие"}</h1>
              {completed ? (
                <Badge tone="success">
                  <CheckCircle2 className="mr-1 h-3 w-3" /> Завершено
                </Badge>
              ) : (
                <Badge tone="warning">Журнал открыт</Badge>
              )}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" /> {session.groupName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> {fmtDate(session.startsAt, detail.timezone, { weekday: "short", day: "2-digit", month: "long", year: "numeric" })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> {fmtTime(session.startsAt, detail.timezone)} – {fmtTime(session.endsAt, detail.timezone)}
              </span>
              {session.room && <span>каб. {session.room}</span>}
              {session.teacher && <span>· {session.teacher}</span>}
            </p>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap gap-2 no-print">
              {dirtyMarks.length > 0 && (
                <Button variant="ghost" onClick={resetMarks} disabled={saving}>
                  Сбросить
                </Button>
              )}
              <Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={saving} disabled={dirtyMarks.length === 0}>
                Сохранить{dirtyMarks.length > 0 ? ` (${dirtyMarks.length})` : ""}
              </Button>
              {!completed && (
                <Button variant="secondary" icon={<CheckCheck className="h-4 w-4" />} onClick={() => setConfirmComplete(true)} disabled={unmarked > 0 || dirtyMarks.length > 0} title={unmarked > 0 ? "Сначала отметьте всех учеников" : dirtyMarks.length > 0 ? "Сначала сохраните изменения" : undefined}>
                  Завершить занятие
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>

      {completed && (
        <div className={cn("mb-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm", canCorrect ? "border-warning/25 bg-warning/[0.08] text-muted" : "border-line/15 bg-ink/[0.03] text-muted")}>
          {canCorrect ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" /> : <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
          <span>
            {canCorrect
              ? "Занятие завершено. Вы можете исправить отметку: каждое исправление фиксируется в журнале аудита, а XP пересчитывается компенсирующими записями без удаления истории."
              : "Занятие завершено. Журнал доступен только для просмотра: исправлять отметки может уполномоченный сотрудник с правом «Исправление отметок»."}
          </span>
        </div>
      )}
      {!canMark && !completed && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-line/15 bg-ink/[0.03] px-4 py-3 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> Режим просмотра: отмечать посещаемость могут преподаватель группы и администраторы.
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUSES.map((s) => (
          <div key={s} className="card card-pad">
            <p className="text-xs text-muted">{ATT_STATUS[s].label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{counts[s]}</p>
          </div>
        ))}
      </div>

      <Card padded={false}>
        <div className="flex flex-col gap-2 border-b border-line/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-base font-semibold">Состав группы</h2>
            <p className="text-xs text-muted">
              Отмечено {Object.values(counts).reduce((a, b) => a + b, 0)} из {detail.total}
              {unmarked > 0 && !readOnly ? ` · без отметки: ${unmarked}` : ""}
              {detail.xpRules ? ` · XP за присутствие: +${detail.xpRules.PRESENT}, за опоздание: +${detail.xpRules.LATE}` : ""}
            </p>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap items-center gap-1.5 no-print">
              <Button variant="secondary" size="sm" onClick={() => markAllStatus("PRESENT", true)} disabled={unmarked === 0}>
                {locale === "kz" ? "Бос → П" : locale === "en" ? "Empty → P" : "Пустые → П"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => markAllStatus("PRESENT", false)}>
                {locale === "kz" ? "Барлығы П" : locale === "en" ? "All P" : "Все П"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => markAllStatus("ABSENT", false)}>
                {locale === "kz" ? "Барлығы Н" : locale === "en" ? "All A" : "Все Н"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => markAllStatus("EXCUSED", false)}>
                {locale === "kz" ? "Барлығы У" : locale === "en" ? "All E" : "Все У"}
              </Button>
            </div>
          )}
        </div>

        {(detail?.members ?? []).length === 0 ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="В группе нет учеников" text="Добавьте учеников в группу, чтобы вести журнал посещаемости." />
        ) : (
          <div className="divide-y divide-line/8">
            {((detail?.members ?? []) as any[]).map((m) => {
              const cur = marks[m.student_id] ?? { status: null, note: "" };
              const changed = initial[m.student_id] && (cur.status !== initial[m.student_id].status || (cur.note ?? "") !== (initial[m.student_id].note ?? ""));
              return (
                <div key={m.student_id} className={cn("px-4 py-4 transition-colors sm:px-5", changed && "bg-warning/[0.04]")}>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar name={m.full_name} color={m.avatar_color} size={40} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          <Link href={`/students/${m.student_id}`} className="hover:text-accent">
                            {m.full_name}
                          </Link>
                        </p>
                        <p className="truncate text-xs text-muted">
                          {m.grade || "—"}
                          {m.marked_at ? ` · отметка ${fmtDateTime(m.marked_at, detail.timezone)}` : ""}
                          {initial[m.student_id]?.status && initial[m.student_id]?.status !== cur.status && cur.status ? (
                            <span className="ml-1.5 text-warning">
                              · было: {ATT_STATUS[initial[m.student_id]!.status!]?.short ?? initial[m.student_id]!.status}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      {readOnly && <span className="ml-auto shrink-0 lg:hidden"><AttendanceBadge status={cur.status} /></span>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Статус ${m.full_name}`}>
                      {STATUSES.map((s) => {
                        const active = cur.status === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            disabled={readOnly}
                            onClick={() => setStatus(m.student_id, s)}
                            aria-pressed={active}
                            className={cn(
                              "min-w-[78px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all disabled:cursor-default",
                              active ? STATUS_STYLE[s].on : cn("border-line/20 text-muted", !readOnly && STATUS_STYLE[s].idle, readOnly && "opacity-60"),
                            )}
                          >
                            {ATT_STATUS[s].short}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {!readOnly ? (
                    <div className="mt-2.5 lg:pl-[52px]">
                      <input
                        className="input h-9 text-xs"
                        value={cur.note}
                        onChange={(e) => setNote(m.student_id, e.target.value)}
                        placeholder="Комментарий к отметке (например, причина отсутствия, справка) — необязательно"
                        maxLength={500}
                        aria-label={`Комментарий для ${m.full_name}`}
                      />
                    </div>
                  ) : cur.note ? (
                    <p className="mt-2 text-xs text-muted lg:pl-[52px]">Комментарий: {cur.note}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {!readOnly && dirtyMarks.length > 0 && (
        <div className="no-print sticky bottom-4 z-20 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-primary/35 bg-[rgb(var(--c-elevated))]/95 px-4 py-3 shadow-glow backdrop-blur">
          <span className="text-sm">
            Несохранённых изменений: <span className="font-semibold text-accent">{dirtyMarks.length}</span>
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={resetMarks} disabled={saving}>
              Отменить
            </Button>
            <Button size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={() => void save()} loading={saving}>
              Сохранить отметки
            </Button>
          </div>
        </div>
      )}

      {Array.isArray(detail.corrections) && detail.corrections.length > 0 && (
        <Card className="mt-5">
          <h3 className="text-sm font-semibold">История корректировок</h3>
          <p className="mt-0.5 text-xs text-muted">Все изменения отметок фиксируются в журнале аудита</p>
          <div className="mt-3 space-y-2">
            {detail.corrections.map((c: any) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-bg-alt/60 px-3 py-2 text-xs">
                <span className="text-ink">
                  <span className="font-medium">{c.actor_name || "Сотрудник"}</span> · {c.meta?.studentName || `Ученик #${c.meta?.studentId ?? "—"}`}:{" "}
                  <span className="text-muted">{c.meta?.from ?? "—"}</span> → <span className="font-semibold text-accent">{c.meta?.to ?? "—"}</span>
                </span>
                <span className="text-muted">{fmtDateTime(c.created_at, detail.timezone)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={confirmComplete}
        onClose={() => !completing && setConfirmComplete(false)}
        title="Завершить занятие?"
        subtitle="После завершения журнал закроется для обычных исправлений"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmComplete(false)} disabled={completing}>
              Отмена
            </Button>
            <Button icon={<CheckCheck className="h-4 w-4" />} onClick={() => void complete()} loading={completing}>
              Завершить занятие
            </Button>
          </>
        }
      >
        <ul className="space-y-2 text-sm text-muted">
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> XP за посещаемость уже начислены в реестр (append-only).</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> Родители учеников с отметкой «Отсутствовал» получили уведомления.</li>
          <li className="flex gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" /> Исправления после завершения доступны уполномоченным сотрудникам и фиксируются в аудите.</li>
        </ul>
      </Modal>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Overview: staff sees journal sessions, students/parents see personal history
// ─────────────────────────────────────────────────────────────────────────────

function OverviewView() {
  const params = useSearchParams();
  const router = useRouter();
  const { locale } = useI18n();
  const { me, can, role, loading: meLoading } = useMe();
  const tz = me?.org?.timezone || "UTC";
  const isStaff = role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER";

  const [groupId, setGroupId] = useState(params.get("groupId") ?? "");
  const [studentId, setStudentId] = useState(params.get("studentId") ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const children = useApi<{ items: { id: number; full_name: string }[] }>(role === "PARENT" && !studentId ? "/api/students?page=1&size=50" : null);
  const groups = useApi<{ items: any[] }>(isStaff ? "/api/groups" : null);

  const effectiveStudent = role === "STUDENT" ? "" : studentId || (role === "PARENT" && (children.data?.items?.length ?? 0) === 1 ? String(children.data!.items[0].id) : "");
  const url = meLoading
    ? null
    : isStaff
      ? `/api/attendance${qs({ groupId: groupId || undefined })}`
      : `/api/attendance${qs({ studentId: effectiveStudent || undefined })}`;
  const { data, error, loading, reload } = useApi<any>(url);

  if (meLoading) return <PageLoader label="Загружаем посещаемость…" />;

  const isSessions = isStaff && data?.mode === "sessions";

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Обучение"
        title="Посещаемость"
        sub={
          isStaff
            ? role === "TEACHER"
              ? "Журнал занятий ваших групп: отметьте состав, сохраните — XP и уведомления родителям уйдут автоматически."
              : "Журнал занятий центра: отметки, пропуски, опоздания и уважительные причины. Все исправления фиксируются в аудите."
            : role === "PARENT"
              ? "История посещаемости ваших детей: даты, статусы, комментарии преподавателя."
              : "Ваша история посещаемости занятий: статусы, комментарии и итоговая доля посещений."
        }
      />

      {/* Filters */}
      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          {isStaff ? (
            <Field label="Группа" className="w-full sm:w-64">
              <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="">Все доступные группы</option>
                {(groups.data?.items ?? []).map((g: any) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <>
              {role === "PARENT" && (
                <Field label="Ребёнок" className="w-full sm:w-64">
                  <Select
                    value={effectiveStudent}
                    onChange={(e) => {
                      setStudentId(e.target.value);
                      router.replace(`/attendance${e.target.value ? `?studentId=${e.target.value}` : ""}`);
                    }}
                  >
                    <option value="">Выберите ребёнка…</option>
                    {(children.data?.items ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="С даты" className="w-full sm:w-44">
                <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </Field>
              <Field label="По дату" className="w-full sm:w-44">
                <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </Field>
            </>
          )}
          {isStaff && (
            <p className="pb-2.5 text-xs text-muted sm:ml-auto">Показаны последние 80 проведённых и открытых занятий. Чтобы начать занятие, откройте его в расписании.</p>
          )}
          {isStaff && (
            <Link href="/schedule" className="btn-secondary btn-sm sm:ml-auto">
              <CalendarDays className="h-4 w-4" /> Расписание
            </Link>
          )}
        </div>
      </Card>

      {loading && !data ? (
        <Card>
          <TableSkeleton rows={7} />
        </Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : isSessions ? (
        <div className="space-y-5">
          {(data.items ?? []).length > 0 && (
            <Card>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    {locale === "kz" ? "Күндер бойынша табель-күнтізбе" : locale === "en" ? "Attendance Calendar" : "Календарь-табель по датам"}
                  </h2>
                  <p className="text-xs text-muted">
                    {locale === "kz" ? "П / О / Н / У белгілеу үшін күнді басыңыз" : locale === "en" ? "Click any date to mark attendance" : "Нажмите на любую дату, чтобы сразу отметить П / О / Н / У"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data.items as any[]).slice(0, 32).map((s) => {
                  const dateLabel = fmtDate(s.starts_at, data.timezone || tz).slice(0, 6);
                  return (
                    <button
                      key={s.session_id ?? s.id}
                      type="button"
                      onClick={() => router.push(`/attendance?session=${s.id}`)}
                      className="flex flex-col items-start rounded-xl border border-line/15 bg-surface-2/60 px-3 py-2 text-left transition-colors hover:border-primary/50 hover:bg-primary/10"
                    >
                      <span className="text-xs font-semibold text-ink">{dateLabel}</span>
                      <span className="text-[11px] text-muted">{s.group_name}</span>
                      <span className="mt-0.5 text-[10px] font-medium text-primary">
                        {s.marked ?? s.marked_count ?? 0}/{s.total_students ?? s.members_count ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}
          <AttendanceMatrix items={data.items ?? []} tz={data.timezone || tz} onOpen={(id) => router.push(`/attendance?session=${id}`)} />
          <SessionsTable items={data.items ?? []} tz={data.timezone || tz} canMark={can("attendance.mark")} onOpen={(id) => router.push(`/attendance?session=${id}`)} />
        </div>
      ) : role === "PARENT" && !effectiveStudent ? (
        <Card>
          <EmptyState icon={<Users className="h-5 w-5" />} title="Выберите ребёнка" text={children.loading ? "Загружаем список детей…" : (children.data?.items?.length ?? 0) === 0 ? "К вашему аккаунту пока не привязан ни один ученик. Обратитесь к администратору центра." : "Чтобы увидеть историю посещаемости, выберите ребёнка в списке выше."} />
        </Card>
      ) : (
        <StudentHistory data={data} tz={tz} from={from} to={to} onFrom={setFrom} onTo={setTo} />
      )}
    </div>
  );
}

function AttendanceMatrix({ items, tz, onOpen }: { items: any[]; tz: string; onOpen: (sessionId: number) => void }) {
  const [groupData, setGroupData] = useState<{ members: any[]; marksBySession: Record<number, Record<number, string>> }>({
    members: [],
    marksBySession: {},
  });
  const [loading, setLoading] = useState(false);

  const firstGroupId = items[0]?.group_id;
  const sameGroupItems = useMemo(
    () => items.filter((s) => s.group_id === firstGroupId).slice(0, 12).reverse(),
    [items, firstGroupId]
  );

  useEffect(() => {
    if (!sameGroupItems.length) return;
    let active = true;
    setLoading(true);
    Promise.all(sameGroupItems.map((s) => api.get<any>(`/api/sessions/${s.session_id ?? s.id}`).catch(() => null)))
      .then((results) => {
        if (!active) return;
        const firstValid = results.find((r) => r?.members?.length);
        const marksBySession: Record<number, Record<number, string>> = {};
        results.forEach((r, idx) => {
          if (!r?.members) return;
          const sid = sameGroupItems[idx].session_id ?? sameGroupItems[idx].id;
          marksBySession[sid] = {};
          for (const m of r.members) {
            if (m.status) marksBySession[sid][m.student_id] = m.status;
          }
        });
        setGroupData({ members: firstValid?.members ?? [], marksBySession });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sameGroupItems]);

  if (!sameGroupItems.length) return null;

  const iconFor = (st?: string) => {
    if (st === "PRESENT") return <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-success/20 text-xs font-bold text-success">✓</span>;
    if (st === "LATE") return <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-warning/20 text-xs font-bold text-warning">О</span>;
    if (st === "ABSENT") return <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-danger/20 text-xs font-bold text-danger">✕</span>;
    if (st === "EXCUSED") return <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-info/20 text-xs font-bold text-info">У</span>;
    return <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line/20 text-[10px] text-muted">—</span>;
  };

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Табель-матрица · {sameGroupItems[0]?.group_name}</h2>
          <p className="text-xs text-muted">Нажмите на любую ячейку или дату, чтобы изменить отметку</p>
        </div>
        {loading && <span className="text-xs text-muted">Загрузка…</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line/10 text-xs text-muted">
              <th className="sticky left-0 bg-surface px-4 py-2.5 font-medium">Ученик</th>
              {sameGroupItems.map((s) => {
                const sid = s.session_id ?? s.id;
                return (
                <th key={sid} className="px-2.5 py-2.5 text-center font-medium">
                  <button type="button" onClick={() => onOpen(sid)} className="hover:text-primary">
                    {fmtDate(s.starts_at, tz).slice(0, 6)}
                  </button>
                </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/8">
            {groupData.members.length === 0 ? (
              <tr>
                <td colSpan={sameGroupItems.length + 1} className="px-4 py-6 text-center text-xs text-muted">
                  {loading ? "Загружаем табель…" : "Нет данных по посещаемости для этой группы"}
                </td>
              </tr>
            ) : (
              groupData.members.map((m) => (
                <tr key={m.student_id} className="hover:bg-surface-2/40">
                  <td className="sticky left-0 bg-surface px-4 py-2.5 font-medium text-ink">{m.full_name}</td>
                  {sameGroupItems.map((s) => {
                    const sid = s.session_id ?? s.id;
                    return (
                    <td key={sid} className="px-2.5 py-2 text-center">
                      <button type="button" onClick={() => onOpen(sid)} title="Открыть занятие">
                        {iconFor(groupData.marksBySession[sid]?.[m.student_id])}
                      </button>
                    </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SessionsTable({ items, tz, canMark, onOpen }: { items: any[]; tz: string; canMark: boolean; onOpen: (sessionId: number) => void }) {
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="Занятий в журнале пока нет" text="Журнал создаётся при начале занятия из расписания. Откройте расписание, выберите занятие и нажмите «Начать занятие»." action={<Link href="/schedule" className="btn-primary btn-sm"><CalendarDays className="h-4 w-4" /> Открыть расписание</Link>} />
      </Card>
    );
  }
  return (
    <>
      <div className="grid gap-3 md:hidden">
        {items.map((s) => (
          <button key={s.session_id} type="button" onClick={() => onOpen(s.session_id)} className="card card-pad block w-full text-left">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.topic || s.group_name}</p>
                <p className="mt-0.5 text-xs text-muted">{fmtDateTime(s.starts_at, tz)} · {s.group_name}</p>
              </div>
              {s.status === "COMPLETED" ? <Badge tone="success">Завершено</Badge> : <Badge tone="warning">Открыто</Badge>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              <span className="rounded-md bg-success/15 px-2 py-1 text-success">Присутствовали: {s.present}</span>
              <span className="rounded-md bg-warning/15 px-2 py-1 text-warning">Опоздали: {s.late}</span>
              <span className="rounded-md bg-danger/15 px-2 py-1 text-danger">Пропустили: {s.absent}</span>
              {s.excused > 0 && <span className="rounded-md bg-secondary/15 px-2 py-1 text-secondary">Уважительно: {s.excused}</span>}
              <span className="rounded-md bg-ink/[0.05] px-2 py-1 text-muted">Отмечено {s.marked}/{s.members}</span>
            </div>
          </button>
        ))}
      </div>

      <Card className="hidden md:block" padded={false}>
        <div className="table-wrap">
          <table className="w-full min-w-[920px]">
            <thead className="border-b border-line/10">
              <tr>
                <th className="th">Дата и время</th>
                <th className="th">Занятие</th>
                <th className="th">Группа</th>
                <th className="th">Отмечено</th>
                <th className="th">Посещаемость</th>
                <th className="th">Статус</th>
                <th className="th text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/8">
              {items.map((s) => (
                <tr key={s.session_id} className="row-hover">
                  <td className="td whitespace-nowrap">{fmtDateTime(s.starts_at, tz)}</td>
                  <td className="td">
                    <span className="block max-w-[240px] truncate font-medium">{s.topic || "Занятие"}</span>
                  </td>
                  <td className="td">
                    <span className="inline-flex items-center gap-2 text-muted">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.course_color || "#7867FF" }} />
                      {s.group_name}
                    </span>
                  </td>
                  <td className="td text-muted">
                    {s.marked}/{s.members}
                  </td>
                  <td className="td">
                    <div className="flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="rounded-md bg-success/15 px-1.5 py-0.5 text-success">П {s.present}</span>
                      <span className="rounded-md bg-warning/15 px-1.5 py-0.5 text-warning">О {s.late}</span>
                      <span className="rounded-md bg-danger/15 px-1.5 py-0.5 text-danger">Н {s.absent}</span>
                      <span className="rounded-md bg-secondary/15 px-1.5 py-0.5 text-secondary">У {s.excused}</span>
                    </div>
                  </td>
                  <td className="td">{s.status === "COMPLETED" ? <Badge tone="success">Завершено</Badge> : <Badge tone="warning">Открыто</Badge>}</td>
                  <td className="td text-right">
                    <Button variant={canMark && s.status !== "COMPLETED" ? "primary" : "secondary"} size="sm" onClick={() => onOpen(s.session_id)}>
                      {canMark && s.status !== "COMPLETED" ? "Продолжить журнал" : "Открыть журнал"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function StudentHistory({ data, tz, from, to, onFrom, onTo }: { data: any; tz: string; from: string; to: string; onFrom: (v: string) => void; onTo: (v: string) => void }) {
  if (!data) return null;
  const counts = data.counts ?? { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
  const items: any[] = data.items ?? [];
  // Client-side date filter (server returns the latest 300 records).
  const filtered = items.filter((r) => {
    const day = ymdInTz(r.starts_at, tz);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
  const shownCounts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 } as Record<string, number>;
  for (const r of filtered) shownCounts[r.status] = (shownCounts[r.status] ?? 0) + 1;
  const total = filtered.length;
  const rate = total ? Math.round(((shownCounts.PRESENT + shownCounts.LATE + shownCounts.EXCUSED) / total) * 100) : 0;

  return (
    <>
      {data.studentName && (
        <p className="mb-4 text-sm text-muted">
          Ученик: <span className="font-medium text-ink">{data.studentName}</span>
        </p>
      )}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Всего занятий" value={total} icon={<CalendarDays className="h-5 w-5" />} tone="primary" />
        <StatCard label="Присутствовал" value={shownCounts.PRESENT} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Опоздал" value={shownCounts.LATE} icon={<Clock className="h-5 w-5" />} tone="warning" />
        <StatCard label="Пропустил" value={shownCounts.ABSENT} hint={shownCounts.EXCUSED ? `уважительных: ${shownCounts.EXCUSED}` : undefined} icon={<ShieldAlert className="h-5 w-5" />} tone="danger" />
        <StatCard label="Посещаемость" value={`${rate}%`} icon={<ClipboardCheck className="h-5 w-5" />} tone="secondary" className="col-span-2 lg:col-span-1" />
      </div>
      <Card className="mb-5" padded={false}>
        <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">Доля посещений за выбранный период</p>
            <ProgressBar className="mt-2" value={rate} tone={rate >= 80 ? "success" : rate >= 55 ? "warning" : "danger"} />
          </div>
          <span className="shrink-0 font-display text-xl font-bold">{rate}%</span>
        </div>
      </Card>

      {items.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="Отметок пока нет" text="Как только преподаватель проведёт занятие и отметит посещаемость, записи появятся здесь." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="За выбранный период записей нет" text="Измените даты фильтра или сбросьте их." action={<Button variant="secondary" size="sm" onClick={() => { onFrom(""); onTo(""); }}>Сбросить период</Button>} />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {filtered.map((r) => (
              <div key={r.id} className="card card-pad">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{fmtDateTime(r.starts_at, tz)}</p>
                    <p className="mt-0.5 text-xs text-muted">{r.group_name}{r.topic ? ` · ${r.topic}` : ""}</p>
                  </div>
                  <AttendanceBadge status={r.status} />
                </div>
                {r.note && <p className="mt-2 rounded-lg bg-ink/[0.03] px-2.5 py-1.5 text-xs text-muted">Комментарий: {r.note}</p>}
              </div>
            ))}
          </div>
          <Card className="hidden md:block" padded={false}>
            <div className="table-wrap">
              <table className="w-full min-w-[700px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">Дата и время</th>
                    <th className="th">Группа</th>
                    <th className="th">Тема занятия</th>
                    <th className="th">Статус</th>
                    <th className="th">Комментарий преподавателя</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {filtered.map((r) => (
                    <tr key={r.id} className="row-hover">
                      <td className="td whitespace-nowrap">{fmtDateTime(r.starts_at, tz)}</td>
                      <td className="td text-muted">{r.group_name}</td>
                      <td className="td">{r.topic || "—"}</td>
                      <td className="td">
                        <AttendanceBadge status={r.status} />
                      </td>
                      <td className="td max-w-[320px] text-muted">{r.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
