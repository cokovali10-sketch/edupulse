"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { api, errMsg, fmtTime } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import {
  addDaysYmd,
  fmtYmdHuman,
  hmInTz,
  MONTHS_NOM,
  mondayIndex,
  startOfDayIso,
  WEEKDAYS_SHORT,
  ymdInTz,
  zonedToUtcIso,
} from "@/lib/tz";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader, Select, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

type View = "day" | "week" | "month";

export default function SchedulePage() {
  const { me, can, role, loading: meLoading } = useMe();
  const toast = useToast();
  const { locale } = useI18n();
  const router = useRouter();
  const tz = me?.org?.timezone || "UTC";
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<string | null>(null);
  const [groupId, setGroupId] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
  const [confirmAction, setConfirmAction] = useState<"delete" | "cancel" | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const today = anchor ?? (me ? ymdInTz(new Date(), tz) : null);

  const { gridStart, days, label } = useMemo(() => {
    if (!today) return { gridStart: "", days: [] as string[], label: "" };
    const [y, m] = today.split("-").map(Number);
    if (view === "day") {
      return { gridStart: today, days: [today], label: `${fmtYmdHuman(today)} ${y}` };
    }
    if (view === "week") {
      const start = addDaysYmd(today, -mondayIndex(today));
      const arr = Array.from({ length: 7 }, (_, i) => addDaysYmd(start, i));
      const end = arr[6];
      const sameMonth = start.slice(0, 7) === end.slice(0, 7);
      const lbl = sameMonth
        ? `${Number(start.slice(8))}–${Number(end.slice(8))} ${MONTHS_NOM[Number(start.slice(5, 7)) - 1]} ${start.slice(0, 4)}`
        : `${fmtYmdHuman(start)} ${start.slice(0, 4)} — ${fmtYmdHuman(end)} ${end.slice(0, 4)}`;
      return { gridStart: start, days: arr, label: lbl };
    }
    const first = `${today.slice(0, 7)}-01`;
    const start = addDaysYmd(first, -mondayIndex(first));
    const lastOfMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const totalDays = Math.ceil((mondayIndex(first) + lastOfMonth) / 7) * 7;
    const arr = Array.from({ length: totalDays }, (_, i) => addDaysYmd(start, i));
    return { gridStart: start, days: arr, label: `${MONTHS_NOM[m - 1]} ${y}` };
  }, [today, view]);

  const fromIso = gridStart ? startOfDayIso(gridStart, tz) : "";
  const toIso = days.length ? startOfDayIso(addDaysYmd(days[days.length - 1], 1), tz) : "";
  const url = gridStart ? `/api/schedule?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}${groupId ? `&groupId=${groupId}` : ""}` : null;
  const { data, error, loading, reload } = useApi<{ items: any[]; timezone: string; canManage?: boolean }>(meLoading ? null : url);
  const groups = useApi<{ items: any[] }>("/api/groups");

  const canManage = can("schedule.manage");
  const canMark = can("attendance.mark");
  const filteredItems = useMemo(() => {
    return (data?.items ?? []).filter((it) => {
      if (teacherFilter && (it.teacher || "") !== teacherFilter) return false;
      if (statusFilter === "CANCELLED" && it.status !== "CANCELLED") return false;
      if (statusFilter === "PLANNED" && it.status === "CANCELLED") return false;
      return true;
    });
  }, [data, teacherFilter, statusFilter]);

  const teacherNames = useMemo(
    () => [...new Set((data?.items ?? []).map((it) => it.teacher).filter(Boolean) as string[])],
    [data],
  );

  const byDay = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const it of filteredItems) {
      const key = ymdInTz(it.starts_at, tz);
      (map[key] = map[key] ?? []).push(it);
    }
    return map;
  }, [filteredItems, tz]);

  const [form, setForm] = useState({ groupId: "", date: "", start: "16:00", end: "17:30", room: "", title: "", repeatWeeks: 1 });
  const [resched, setResched] = useState({ date: "", start: "", end: "", room: "" });

  function shift(delta: number) {
    if (!today) return;
    if (view === "day") setAnchor(addDaysYmd(today, delta));
    else if (view === "week") setAnchor(addDaysYmd(today, delta * 7));
    else {
      const [y, m] = today.split("-").map(Number);
      const d = new Date(Date.UTC(y, m - 1 + delta, 1));
      setAnchor(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`);
    }
  }

  function openCreate(day?: string, preset?: { start?: string; end?: string; groupId?: number }) {
    setForm({
      groupId: preset?.groupId ? String(preset.groupId) : groupId || "",
      date: day || today || "",
      start: preset?.start || "16:00",
      end: preset?.end || "17:30",
      room: "",
      title: "",
      repeatWeeks: 1,
    });
    setCreateOpen(true);
  }

  async function createLesson() {
    if (!form.groupId || !form.date || !form.start || !form.end) {
      toast.error("Заполните группу, дату и время");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post<any>("/api/schedule", {
        groupId: Number(form.groupId),
        startsAt: zonedToUtcIso(form.date, form.start, tz),
        endsAt: zonedToUtcIso(form.date, form.end, tz),
        room: form.room || null,
        title: form.title || null,
        repeatWeeks: Number(form.repeatWeeks) || 1,
      });
      toast.success(res.created > 1 ? `Создано занятий: ${res.created}. Участники получили уведомления.` : "Занятие создано и добавлено в расписание");
      setCreateOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function openSelected(it: any) {
    setSelected(it);
    setResched({ date: ymdInTz(it.starts_at, tz), start: hmInTz(it.starts_at, tz), end: hmInTz(it.ends_at, tz), room: it.room ?? "" });
  }

  async function patchSelected(body: any, okMsg: string) {
    if (!selected) return;
    setBusy(true);
    try {
      await api.patch(`/api/schedule/${selected.id}`, body);
      toast.success(okMsg);
      setSelected(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function runConfirmedScheduleAction() {
    if (!selected || !confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction === "delete") {
        await api.del(`/api/schedule/${selected.id}`);
        toast.success("Занятие удалено");
      } else {
        await api.patch(`/api/schedule/${selected.id}`, { action: "cancel" });
        toast.success("Занятие отменено, участники уведомлены");
      }
      setConfirmAction(null);
      setSelected(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function statusBadge(it: any) {
    if (it.status === "CANCELLED") return <Badge tone="danger">Отменено</Badge>;
    if (it.session_status === "COMPLETED") return <Badge tone="success">Проведено</Badge>;
    if (it.session_status === "ONGOING") return <Badge tone="warning">Журнал открыт</Badge>;
    return null;
  }

  const activeGroups = (groups.data?.items ?? []).filter((g: any) => g.is_active && g.teacher);

  if (meLoading || !today) return <PageLoader label="Загружаем расписание…" />;

  const todayYmd = today;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Оқыту" : locale === "en" ? "Learning" : "Обучение"}
        title={locale === "kz" ? "Сабақ кестесі" : locale === "en" ? "Schedule" : "Расписание"}
        sub={
          locale === "kz"
            ? `Орталық уақыт белдеуі: ${tz}. Барлық сабақтар мен уақыт сәйкестігін автоматты тексеру.`
            : locale === "en"
            ? `Center timezone: ${tz}. All classes with automatic conflict checks.`
            : `Часовой пояс центра: ${tz}. ${role === "STUDENT" ? "Занятия ваших групп." : role === "PARENT" ? "Занятия групп ваших детей." : role === "TEACHER" ? "Занятия ваших групп." : "Все занятия центра. Конфликты по преподавателю, группе и кабинету проверяются автоматически."}`
        }
        actions={
          canManage ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => openCreate()}>
              Создать занятие
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <button className="btn-icon" onClick={() => shift(-1)} aria-label={view === "week" ? "Предыдущая неделя" : "Предыдущий месяц"}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button className="btn-icon" onClick={() => shift(1)} aria-label={view === "week" ? "Следующая неделя" : "Следующий месяц"}>
              <ChevronRight className="h-4 w-4" />
            </button>
            <Button variant="secondary" size="sm" onClick={() => setAnchor(ymdInTz(new Date(), tz))}>
              Сегодня
            </Button>
            <h2 className="ml-2 font-display text-base font-semibold sm:text-lg">{label}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select className="w-44" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Фильтр по группе">
              <option value="">Все группы</option>
              {(groups.data?.items ?? []).map((g: any) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            {teacherNames.length > 0 && (
              <Select className="w-44" value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)} aria-label="Фильтр по преподавателю">
                <option value="">Все преподаватели</option>
                {teacherNames.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            )}
            <Select className="w-36" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Статус">
              <option value="">Все статусы</option>
              <option value="PLANNED">Активные</option>
              <option value="CANCELLED">Отменённые</option>
            </Select>
            <div className="flex rounded-xl border border-border bg-bg-alt/70 p-1">
              {(["day", "week", "month"] as View[]).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={cn("rounded-lg px-3 py-1.5 text-xs font-medium transition-all", view === v ? "bg-primary text-white" : "text-muted hover:text-ink")}>
                  {v === "day" ? "День" : v === "week" ? "Неделя" : "Месяц"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <PageLoader label="Загружаем занятия…" />
      ) : view === "day" ? (
        <Card className="card-pad">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">{fmtYmdHuman(todayYmd)}</h3>
            {canManage && (
              <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openCreate(todayYmd)}>
                Добавить занятие
              </Button>
            )}
          </div>
          {(byDay[todayYmd] ?? []).length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="На этот день занятий нет" />
          ) : (
            <div className="space-y-2.5">
              {(byDay[todayYmd] ?? []).map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => openSelected(it)}
                  className={cn("flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-elevated/45 p-3.5 text-left hover:border-primary/40", it.status === "CANCELLED" && "opacity-60")}
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: it.course_color || "#8B5CF6" }} />
                    <div className="min-w-0">
                      <p className={cn("truncate text-sm font-semibold", it.status === "CANCELLED" && "line-through")}>{it.title}</p>
                      <p className="truncate text-xs text-muted">{it.group_name}{it.teacher ? ` · ${it.teacher}` : ""}{it.room ? ` · каб. ${it.room}` : ""}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="primary">{fmtTime(it.starts_at, tz)}–{fmtTime(it.ends_at, tz)}</Badge>
                    {statusBadge(it)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      ) : view === "week" ? (
        <div className="grid gap-3 md:grid-cols-7">
          {days.map((d) => {
            const isToday = d === todayYmd;
            const items = byDay[d] ?? [];
            return (
              <div key={d} className={cn("flex min-h-[150px] flex-col rounded-2xl border p-2.5 md:min-h-[320px]", isToday ? "border-primary/45 bg-primary/[0.06]" : "border-line/12 bg-ink/[0.02]")}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className={cn("text-xs font-semibold uppercase tracking-wider", isToday ? "text-accent" : "text-muted")}>{WEEKDAYS_SHORT[mondayIndex(d)]}</span>
                  <span className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold", isToday ? "bg-primary text-white" : "text-muted")}>{Number(d.slice(8))}</span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  {items.length === 0 && <span className="px-1 text-[11px] text-muted/60">—</span>}
                  {items.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => openSelected(it)}
                      className={cn(
                        "rounded-xl border-l-[3px] px-2.5 py-2 text-left transition-all hover:-translate-y-0.5 hover:bg-ink/[0.05]",
                        it.status === "CANCELLED" ? "border-l-danger/60 bg-danger/[0.06] opacity-70" : "bg-ink/[0.04]",
                      )}
                      style={it.status !== "CANCELLED" ? { borderLeftColor: it.course_color || "#7867FF" } : undefined}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className={cn("text-[11px] font-semibold", it.status === "CANCELLED" ? "line-through" : "text-accent")}>{fmtTime(it.starts_at, tz)}</span>
                        {it.session_status === "COMPLETED" && <span className="h-1.5 w-1.5 rounded-full bg-success" title="Проведено" />}
                        {it.session_status === "ONGOING" && <span className="h-1.5 w-1.5 rounded-full bg-warning" title="Журнал открыт" />}
                      </span>
                      <span className={cn("mt-0.5 block truncate text-xs font-medium", it.status === "CANCELLED" && "line-through")}>{it.title}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">{it.group_name}</span>
                      {it.room && <span className="mt-0.5 block truncate text-[11px] text-muted/80">каб. {it.room}</span>}
                    </button>
                  ))}
                </div>
                {canManage && (
                  <button type="button" onClick={() => openCreate(d)} className="mt-2 flex items-center justify-center gap-1 rounded-lg py-1 text-[11px] text-muted transition-colors hover:bg-primary/10 hover:text-accent" aria-label={`Добавить занятие на ${d}`}>
                    <Plus className="h-3 w-3" /> занятие
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Mobile month agenda */}
          <div className="space-y-2.5 sm:hidden">
            {days.filter((d) => (byDay[d] ?? []).length > 0).length === 0 ? (
              <Card><EmptyState icon={<CalendarDays className="h-5 w-5" />} title="В этом месяце занятий нет" /></Card>
            ) : (
              days.filter((d) => (byDay[d] ?? []).length > 0).map((d) => (
                <Card key={d} className="p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span className={d === todayYmd ? "text-accent" : "text-ink"}>{fmtYmdHuman(d)}</span>
                    {canManage && (
                      <button type="button" onClick={() => openCreate(d)} className="text-primary hover:underline">+ занятие</button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {(byDay[d] ?? []).map((it) => (
                      <button key={it.id} type="button" onClick={() => openSelected(it)} className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-elevated/40 px-3 py-2 text-left text-xs">
                        <span className="truncate font-medium">{it.title} · <span className="text-muted">{it.group_name}</span></span>
                        <span className="shrink-0 font-semibold text-accent">{fmtTime(it.starts_at, tz)}</span>
                      </button>
                    ))}
                  </div>
                </Card>
              ))
            )}
          </div>

          <Card padded={false} className="hidden overflow-hidden sm:block">
            <div className="grid grid-cols-7 border-b border-line/10">
              {WEEKDAYS_SHORT.map((w) => (
                <div key={w} className="px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const isToday = d === todayYmd;
                const inMonth = d.slice(0, 7) === today.slice(0, 7);
                const items = byDay[d] ?? [];
                return (
                  <div key={d} className={cn("group min-h-[104px] border-b border-r border-line/8 p-1.5 sm:min-h-[128px] sm:p-2", !inMonth && "bg-ink/[0.02] opacity-55")}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold", isToday ? "bg-primary text-white" : inMonth ? "" : "text-muted")}>{Number(d.slice(8))}</span>
                    {canManage && inMonth && (
                      <button type="button" onClick={() => openCreate(d)} className="rounded-md p-0.5 text-muted opacity-0 transition-all hover:bg-primary/15 hover:text-accent focus:opacity-100 group-hover:opacity-100 sm:opacity-60" aria-label={`Добавить занятие на ${d}`}>
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {items.slice(0, 4).map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => openSelected(it)}
                        className={cn(
                          "flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-ink/[0.06]",
                          it.status === "CANCELLED" && "opacity-60 line-through",
                        )}
                      >
                        <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: it.course_color || "#7867FF" }} />
                        <span className="shrink-0 font-semibold">{fmtTime(it.starts_at, tz)}</span>
                        <span className="truncate text-muted">{it.group_name}</span>
                      </button>
                    ))}
                    {items.length > 4 && <p className="px-1.5 text-[11px] text-muted">ещё {items.length - 4}…</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        </>
      )}

      {data && data.items.length === 0 && view === "week" && (
        <p className="mt-4 text-center text-sm text-muted">
          На этой неделе занятий нет{canManage ? " — создайте первое занятие кнопкой выше." : "."}
        </p>
      )}

      {/* Lesson details */}
      <Modal
        open={selected !== null}
        onClose={() => !busy && setSelected(null)}
        title={selected?.title ?? "Занятие"}
        subtitle={selected ? `${selected.group_name}${selected.teacher ? ` · ${selected.teacher}` : ""}` : undefined}
        size="lg"
        footer={
          selected ? (
            <>
              {canManage && selected.status === "PLANNED" && (
                <Button variant="danger" icon={<Ban className="h-4 w-4" />} onClick={() => setConfirmAction("cancel")} disabled={busy}>
                  Отменить
                </Button>
              )}
              {canManage && selected.status === "CANCELLED" && (
                <>
                  <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => void patchSelected({ action: "restore" }, "Занятие восстановлено")} disabled={busy}>
                    Восстановить
                  </Button>
                  <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmAction("delete")} disabled={busy}>
                    Удалить
                  </Button>
                </>
              )}
              {(canMark || (selected.session_id && can("attendance.view"))) && selected.status !== "CANCELLED" && (
                <Button
                  icon={<CalendarDays className="h-4 w-4" />}
                  onClick={() => {
                    const target = selected.session_id ? `/attendance?session=${selected.session_id}` : `/attendance?scheduleId=${selected.id}`;
                    setSelected(null);
                    router.push(target);
                  }}
                >
                  {selected.session_id ? "Открыть журнал" : "Начать занятие"}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">{statusBadge(selected)}{selected.course && <Badge tone="accent">{selected.course}</Badge>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-muted"><CalendarDays className="h-3.5 w-3.5" /> Дата</p>
                <p className="mt-1 font-medium">{fmtYmdHuman(ymdInTz(selected.starts_at, tz))} {ymdInTz(selected.starts_at, tz).slice(0, 4)}, {WEEKDAYS_SHORT[mondayIndex(ymdInTz(selected.starts_at, tz))]}</p>
              </div>
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-muted"><Clock className="h-3.5 w-3.5" /> Время</p>
                <p className="mt-1 font-medium">{hmInTz(selected.starts_at, tz)} – {hmInTz(selected.ends_at, tz)} <span className="text-xs font-normal text-muted">({tz})</span></p>
              </div>
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-muted"><MapPin className="h-3.5 w-3.5" /> Кабинет</p>
                <p className="mt-1 font-medium">{selected.room || "Не указан"}</p>
              </div>
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-muted"><UserRound className="h-3.5 w-3.5" /> Преподаватель</p>
                <p className="mt-1 font-medium">{selected.teacher || "Не назначен"}</p>
              </div>
            </div>
            {selected.session_id && selected.status !== "CANCELLED" && (
              <p className="text-sm text-muted">В журнале отмечено {selected.marked} из {selected.members} учеников.</p>
            )}

            {canManage && selected.status === "PLANNED" && (
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                <p className="mb-3 text-sm font-semibold">Перенести занятие</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Новая дата">
                    <input className="input" type="date" value={resched.date} onChange={(e) => setResched({ ...resched, date: e.target.value })} />
                  </Field>
                  <Field label="Кабинет">
                    <input className="input" value={resched.room} onChange={(e) => setResched({ ...resched, room: e.target.value })} placeholder="Например, 204" />
                  </Field>
                  <Field label="Начало">
                    <input className="input" type="time" value={resched.start} onChange={(e) => setResched({ ...resched, start: e.target.value })} />
                  </Field>
                  <Field label="Окончание">
                    <input className="input" type="time" value={resched.end} onChange={(e) => setResched({ ...resched, end: e.target.value })} />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busy}
                    onClick={() =>
                      void patchSelected(
                        {
                          startsAt: zonedToUtcIso(resched.date, resched.start, tz),
                          endsAt: zonedToUtcIso(resched.date, resched.end, tz),
                          room: resched.room || null,
                        },
                        "Занятие перенесено, участники уведомлены",
                      )
                    }
                  >
                    Перенести и уведомить
                  </Button>
                </div>
              </div>
            )}
            {selected.status === "CANCELLED" && (
              <p className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/[0.07] px-3.5 py-2.5 text-sm text-muted">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" /> Занятие отменено. Участники получили уведомление. Восстановление доступно, если нет конфликтов расписания.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Create */}
      <Modal
        open={createOpen}
        onClose={() => !busy && setCreateOpen(false)}
        title="Новое занятие"
        subtitle="Конфликты по группе, преподавателю и кабинету проверяются автоматически"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={busy}>
              Отмена
            </Button>
            <Button onClick={() => void createLesson()} loading={busy} disabled={!form.groupId}>
              Создать
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Группа" required className="sm:col-span-2" hint={activeGroups.length === 0 ? "Нет групп с назначенным преподавателем — сначала назначьте преподавателя в настройках группы." : undefined}>
            <select className="input" value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              <option value="">Выберите группу…</option>
              {activeGroups.map((g: any) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.teacher}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Дата" required>
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Кабинет">
            <input className="input" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="204" />
          </Field>
          <Field label="Начало" required>
            <input className="input" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </Field>
          <Field label="Окончание" required>
            <input className="input" type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
          </Field>
          <Field label="Тема занятия" hint="По умолчанию — название курса">
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Например, Функции и модули" />
          </Field>
          <Field label="Повторять каждую неделю" hint="От 1 до 16 занятий подряд">
            <input className="input" type="number" min={1} max={16} value={form.repeatWeeks} onChange={(e) => setForm({ ...form, repeatWeeks: Number(e.target.value) })} />
          </Field>
          <p className="text-xs text-muted sm:col-span-2">Время указано в часовом поясе центра ({tz}). Ученики, родители и преподаватель получат уведомления о новом занятии.</p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => !busy && setConfirmAction(null)}
        onConfirm={runConfirmedScheduleAction}
        loading={busy}
        title={confirmAction === "delete" ? "Удалить занятие?" : "Отменить занятие?"}
        confirmLabel={confirmAction === "delete" ? "Удалить" : "Отменить занятие"}
        message={
          confirmAction === "delete"
            ? "Занятие будет удалено из расписания. Если по нему уже есть журнал, используйте отмену."
            : "Занятие будет отменено, а ученики, родители и преподаватель получат уведомление."
        }
      />
    </div>
  );
}
