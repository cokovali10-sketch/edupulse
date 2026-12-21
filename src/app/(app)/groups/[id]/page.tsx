"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, ClipboardCheck, GraduationCap, Plus, Search, Settings2, Trash2, Users } from "lucide-react";
import { api, errMsg, fmtDateTime, fmtNum, fmtTime } from "@/lib/client";
import { useApi, useDebounced } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useToast } from "@/components/providers";
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, LevelPill, Modal, PageHeader, PageLoader, ProgressBar, SectionTitle, StatCard, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { can } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>(`/api/groups/${id}`);
  const canManage = can("groups.manage");
  const canAddMembers = Boolean(data?.canManage || data?.isOwnerTeacher);
  const [studentSearch, setStudentSearch] = useState("");
  const debStudentSearch = useDebounced(studentSearch, 250);
  const students = useApi<{ items: any[] }>(
    canAddMembers && data && can("students.view") ? `/api/students?page=1&size=100&query=${encodeURIComponent(debStudentSearch)}` : null,
  );
  const courses = useApi<{ items: any[] }>(canManage && can("courses.view") ? "/api/courses" : null);
  const teachers = useApi<{ items: any[] }>(canManage && can("teachers.manage") ? "/api/teachers" : null);
  const branches = useApi<{ items: any[] }>(canManage && can("settings.manage") ? "/api/branches" : null);

  const [addOpen, setAddOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [removeTarget, setRemoveTarget] = useState<any | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ name: "", capacity: 12, courseId: "", teacherId: "", branchId: "", isActive: true });
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <PageLoader label="Загружаем группу…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const g = data;
  const memberIds = new Set((g.members ?? []).map((m: any) => m.studentId));
  const free = g.capacity - g.membersCount;

  async function addMember() {
    if (!studentId) return;
    setBusy(true);
    try {
      const res = await api.post<any>(`/api/groups/${id}/members`, { studentId: Number(studentId) });
      toast.success(`${res.studentName ?? "Ученик"} добавлен(а) в группу`);
      setAddOpen(false);
      setStudentId("");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function doRemoveMember() {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await api.del(`/api/groups/${id}/members?studentId=${removeTarget.studentId}`);
      toast.success("Ученик исключён из группы");
      setRemoveTarget(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function removeMember(m: any) {
    setRemoveTarget(m);
  }

  function openEdit() {
    setEdit({
      name: g.name,
      capacity: g.capacity,
      courseId: g.courseId ? String(g.courseId) : "",
      teacherId: g.teacherId ? String(g.teacherId) : "",
      branchId: g.branchId ? String(g.branchId) : "",
      isActive: g.isActive,
    });
    setEditOpen(true);
  }

  async function saveEdit() {
    setBusy(true);
    try {
      await api.patch(`/api/groups/${id}`, {
        name: edit.name,
        capacity: Number(edit.capacity),
        courseId: edit.courseId ? Number(edit.courseId) : null,
        teacherId: edit.teacherId ? Number(edit.teacherId) : null,
        branchId: edit.branchId ? Number(edit.branchId) : null,
        isActive: edit.isActive,
      });
      toast.success("Группа обновлена");
      setEditOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <Link href="/groups" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Все группы
      </Link>

      <Card className="relative mb-5 overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-3xl" style={{ background: `${g.courseColor || "#7867FF"}44` }} />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: g.courseColor || "#7867FF" }}>
            <Users className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{g.name}</h1>
              {g.isActive ? <Badge tone="success">Активна</Badge> : <Badge tone="muted">Архив</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted">
              {g.course || "Курс не назначен"}{g.teacher ? ` · ${g.teacher}` : " · преподаватель не назначен"}{g.branch ? ` · ${g.branch}` : ""}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <ProgressBar className="max-w-xs" value={g.capacity ? Math.min(100, Math.round((g.membersCount / g.capacity) * 100)) : 0} tone={g.membersCount >= g.capacity ? "warning" : "primary"} />
              <span className="shrink-0 text-xs text-muted">{g.membersCount}/{g.capacity} · свободно {Math.max(0, free)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            {canAddMembers && (
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)} disabled={free <= 0} title={free <= 0 ? "Группа заполнена" : undefined}>
                Добавить ученика
              </Button>
            )}
            {canManage && (
              <Button variant="secondary" icon={<Settings2 className="h-4 w-4" />} onClick={openEdit}>
                Настройки группы
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Учеников" value={g.membersCount} hint={`мест свободно: ${Math.max(0, free)}`} icon={<GraduationCap className="h-5 w-5" />} tone="primary" />
        <StatCard label="Средняя посещаемость" value={`${g.stats.avgAttendance}%`} hint="по группе за всё время" icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Средний XP" value={fmtNum(g.stats.avgXp)} hint="на ученика" icon={<Users className="h-5 w-5" />} tone="accent" />
        <StatCard label="Занятий проведено" value={g.stats.sessionsHeld} hint="по журналу посещаемости" icon={<CalendarDays className="h-5 w-5" />} tone="secondary" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" padded={false}>
          <div className="p-5 pb-0 sm:p-6 sm:pb-0">
            <SectionTitle title="Состав группы" sub={g.members.length === 0 && !g.isOwnerTeacher ? "Состав виден администраторам и преподавателю группы" : "Ученики, их уровень и посещаемость"} />
          </div>
          {g.members.length === 0 ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="В группе пока нет учеников" text={canAddMembers ? "Нажмите «Добавить ученика», чтобы зачислить первого." : undefined} className="pb-10" />
          ) : (
            <div className="table-wrap">
              <table className="w-full min-w-[680px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">Ученик</th>
                    <th className="th">Уровень</th>
                    <th className="th">XP</th>
                    <th className="th">Посещаемость</th>
                    <th className="th text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {g.members.map((m: any) => (
                    <tr key={m.studentId} className="row-hover">
                      <td className="td">
                        <Link href={`/students/${m.studentId}`} className="flex items-center gap-3">
                          <Avatar name={m.fullName} color={m.avatarColor} size={34} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium hover:text-accent">{m.fullName}</span>
                            <span className="block truncate text-xs text-muted">{m.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="td"><LevelPill level={m.level} name={m.levelName} /></td>
                      <td className="td font-semibold">{fmtNum(m.xp)}</td>
                      <td className="td">
                        <div className="flex items-center gap-2">
                          <ProgressBar className="w-20" value={m.attendanceRate} tone={m.attendanceRate >= 75 ? "success" : m.attendanceRate >= 50 ? "warning" : "danger"} />
                          <span className="text-xs text-muted">{m.sessions ? `${m.attendanceRate}%` : "нет данных"}</span>
                        </div>
                      </td>
                      <td className="td text-right">
                        {canAddMembers && (
                          <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => void removeMember(m)} aria-label={`Исключить ${m.fullName}`} title="Исключить из группы">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <SectionTitle title="Ближайшие занятия" action={<Link href={`/schedule?groupId=${id}`} className="link text-xs">Расписание</Link>} />
            {g.upcoming.length === 0 ? (
              <p className="py-4 text-sm text-muted">Занятий не запланировано.</p>
            ) : (
              <div className="space-y-2.5">
                {g.upcoming.map((u: any) => (
                  <div key={u.id} className="flex items-center gap-3 rounded-xl border border-line/10 bg-ink/[0.025] px-3 py-2.5">
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/15 text-accent">
                      <span className="text-[10px] font-semibold leading-none">{fmtTime(u.starts_at)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{u.topic || "Занятие"}</p>
                      <p className="truncate text-xs text-muted">{fmtDateTime(u.starts_at)}{u.room ? ` · каб. ${u.room}` : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <SectionTitle title="История занятий" sub="Последние занятия группы" />
            {g.recentSessions.length === 0 ? (
              <p className="py-4 text-sm text-muted">Занятий ещё не было.</p>
            ) : (
              <div className="divide-line">
                {g.recentSessions.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 py-2.5 text-sm first:pt-0">
                    <span className="min-w-0">
                      <span className="block truncate">{s.topic || "Занятие"}</span>
                      <span className="block text-[11px] text-muted">{fmtDateTime(s.starts_at)}</span>
                    </span>
                    <span className="shrink-0">
                      {s.status === "CANCELLED" ? (
                        <Badge tone="danger">Отменено</Badge>
                      ) : s.session_id ? (
                        can("attendance.view") ? (
                          <Link href={`/attendance?session=${s.session_id}`} className="link text-xs">{s.topic ? `отмечено ${s.marked}` : `отмечено ${s.marked}`}</Link>
                        ) : (
                          <Badge tone="success">Проведено</Badge>
                        )
                      ) : (
                        <Badge tone={new Date(s.starts_at).getTime() < Date.now() ? "muted" : "secondary"}>{new Date(s.starts_at).getTime() < Date.now() ? "Не отмечено" : "Запланировано"}</Badge>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Add member */}
      <Modal open={addOpen} onClose={() => !busy && setAddOpen(false)} title="Добавить ученика в группу" subtitle={`Свободных мест: ${Math.max(0, free)} из ${g.capacity}`} footer={<><Button variant="ghost" onClick={() => setAddOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void addMember()} loading={busy} disabled={!studentId}>Добавить</Button></>}>
        <div className="mb-3 relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Поиск ученика по ФИО или email…" value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
        </div>
        {students.loading ? (
          <PageLoader />
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {(students.data?.items ?? []).filter((s: any) => s.is_active && !memberIds.has(s.id)).length === 0 ? (
              <p className="text-sm text-muted">Нет доступных учеников для добавления. Ученика можно создать в разделе «Ученики» и сразу выбрать эту группу.</p>
            ) : (
              (students.data?.items ?? []).filter((s: any) => s.is_active && !memberIds.has(s.id)).map((s: any) => (
                <button key={s.id} type="button" onClick={() => setStudentId(String(s.id))} className={cn("flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all", studentId === String(s.id) ? "border-primary/50 bg-primary/10" : "border-line/15 hover:border-primary/30")}>
                  <Avatar name={s.full_name} color={s.avatar_color} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{s.full_name}</span>
                    <span className="block truncate text-xs text-muted">{s.grade || "—"}{s.groups ? ` · ${s.groups}` : " · без группы"}</span>
                  </span>
                  <LevelPill level={s.level} xp={s.xp} />
                </button>
              ))
            )}
          </div>
        )}
      </Modal>

      {/* Edit */}
      <Modal open={editOpen} onClose={() => !busy && setEditOpen(false)} title="Настройки группы" size="lg" footer={<><Button variant="ghost" onClick={() => setEditOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void saveEdit()} loading={busy}>Сохранить</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название" required className="sm:col-span-2"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Курс">
            <select className="input" value={edit.courseId} onChange={(e) => setEdit({ ...edit, courseId: e.target.value })}>
              <option value="">Не выбран</option>
              {(courses.data?.items ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
          <Field label="Преподаватель">
            <select className="input" value={edit.teacherId} onChange={(e) => setEdit({ ...edit, teacherId: e.target.value })}>
              <option value="">Не назначен</option>
              {(teachers.data?.items ?? []).filter((t: any) => t.is_active || String(t.id) === edit.teacherId).map((t: any) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </Field>
          <Field label="Филиал">
            <select className="input" value={edit.branchId} onChange={(e) => setEdit({ ...edit, branchId: e.target.value })}>
              <option value="">Не выбран</option>
              {(branches.data?.items ?? []).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Вместимость" hint={`Не меньше числа учеников (${g.membersCount})`}>
            <input className="input" type="number" min={Math.max(1, g.membersCount)} max={200} value={edit.capacity} onChange={(e) => setEdit({ ...edit, capacity: Number(e.target.value) })} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />
            Группа активна <span className="text-xs text-muted">(снятие флага архивирует группу и отменяет будущие занятия)</span>
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => !busy && setRemoveTarget(null)}
        onConfirm={doRemoveMember}
        loading={busy}
        title="Исключить ученика из группы?"
        confirmLabel="Исключить"
        message={removeTarget ? `Исключить «${removeTarget.fullName}» из группы?` : ""}
      />
    </div>
  );
}
