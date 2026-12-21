"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, GraduationCap, Pencil, Plus, Search, UserRound, Users } from "lucide-react";
import { api, errMsg, fmtDateTime } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { resolveTeacherCover } from "@/lib/media";
import { useToast } from "@/components/providers";
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader, SafeImage, SectionTitle, StatCard, TableSkeleton, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface TeacherRow {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_color: string | null;
  specialization: string | null;
  is_active: number;
  branch: string | null;
  groups: number;
  students: number;
  sessions: number;
}

const EMPTY = { fullName: "", email: "", password: "", phone: "", specialization: "", bio: "" };

export default function TeachersPage() {
  const { can } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ items: TeacherRow[] }>("/api/teachers");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ fullName: "", phone: "", specialization: "", bio: "" });
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<TeacherRow | null>(null);

  const canManage = can("teachers.manage");
  const detail = useApi<any>(detailId ? `/api/teachers/${detailId}` : null);

  async function create() {
    setFormError(null);
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 8) {
      setFormError("Заполните ФИО, email и пароль (минимум 8 символов)");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/teachers", { ...form, phone: form.phone || null, specialization: form.specialization || null, bio: form.bio || null });
      toast.success("Преподаватель добавлен");
      setOpen(false);
      setForm(EMPTY);
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!detailId) return;
    setSaving(true);
    try {
      await api.patch(`/api/teachers/${detailId}`, { fullName: edit.fullName, phone: edit.phone || null, specialization: edit.specialization || null, bio: edit.bio || null });
      toast.success("Данные преподавателя обновлены");
      setEditOpen(false);
      detail.reload();
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  async function doArchive() {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      await api.del(`/api/teachers/${archiveTarget.id}`);
      toast.success("Преподаватель архивирован");
      setArchiveTarget(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  const filtered = (data?.items ?? []).filter((t) => {
    if (!showArchived && !t.is_active) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return t.full_name.toLowerCase().includes(q) || (t.specialization || "").toLowerCase().includes(q) || t.email.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Люди"
        title="Преподаватели"
        sub="Состав преподавателей центра, их группы, нагрузка и активность."
        actions={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Добавить преподавателя</Button> : undefined}
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              placeholder="Поиск по ФИО, специализации или email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--c-primary))]"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Показать архив
          </label>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={6} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<UserRound className="h-5 w-5" />} title="Преподавателей не найдено" text="Измените фильтры поиска или добавьте преподавателя." action={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Добавить преподавателя</Button> : undefined} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t, idx) => {
            const cover = resolveTeacherCover(idx);
            return (
            <Card key={t.id} padded={false} className={cn("card-hover flex flex-col overflow-hidden", !t.is_active && "opacity-60")}>
              <div className="relative h-28 w-full overflow-hidden">
                <SafeImage src={cover.url} alt={cover.alt} className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
              </div>
              <div className="flex flex-1 flex-col p-5 pt-0 -mt-7 relative">
              <div className="flex items-start gap-3">
                <Avatar name={t.full_name} color={t.avatar_color} size={52} className="ring-4 ring-surface" />
                <div className="min-w-0 flex-1 pt-5">
                  <p className="truncate font-semibold">{t.full_name}</p>
                  <p className="truncate text-xs text-muted">{t.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {t.specialization && <Badge tone="accent">{t.specialization}</Badge>}
                    {t.branch && <Badge tone="muted">{t.branch}</Badge>}
                    {!t.is_active && <Badge tone="danger">Архив</Badge>}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border/70 bg-bg-alt/60 p-3 text-center">
                <div><p className="font-display text-lg font-bold">{t.groups}</p><p className="text-[11px] text-muted">групп</p></div>
                <div><p className="font-display text-lg font-bold">{t.students}</p><p className="text-[11px] text-muted">учеников</p></div>
                <div><p className="font-display text-lg font-bold">{t.sessions}</p><p className="text-[11px] text-muted">занятий</p></div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Button variant="secondary" size="sm" className="flex-1 justify-center" onClick={() => setDetailId(t.id)}>
                  Подробнее
                </Button>
                {canManage && t.is_active === 1 && (
                  <Button variant="ghost" size="sm" onClick={() => setArchiveTarget(t)}>
                    Архив
                  </Button>
                )}
              </div>
              </div>
            </Card>
          );
          })}
        </div>
      )}

      {/* Create */}
      <Modal open={open} onClose={() => !saving && setOpen(false)} title="Новый преподаватель" size="lg" footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Отмена</Button><Button onClick={() => void create()} loading={saving}>Создать</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ФИО" required className="sm:col-span-2"><input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Петрова Анна Сергеевна" autoComplete="off" /></Field>
          <Field label="Email (логин)" required><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" /></Field>
          <Field label="Пароль" required hint="Минимум 8 символов"><input className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="Специализация"><input className="input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="Python, веб-разработка" /></Field>
          <Field label="Телефон"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="О преподавателе" className="sm:col-span-2"><textarea className="input min-h-[80px]" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Опыт, образование, достижения" /></Field>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
        </div>
      </Modal>

      {/* Detail */}
      <Modal
        open={detailId !== null}
        onClose={() => { setDetailId(null); setEditOpen(false); }}
        title={detail.data?.full_name ?? "Преподаватель"}
        subtitle={detail.data?.specialization || detail.data?.email || undefined}
        size="xl"
        footer={
          detail.data ? (
            canManage ? (
              <>
                <Button variant="ghost" onClick={() => { if (editOpen) setEditOpen(false); else { setDetailId(null); setEditOpen(false); } }}>
                  {editOpen ? "Отмена" : "Закрыть"}
                </Button>
                {!editOpen ? (
                  <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => { setEdit({ fullName: detail.data.full_name, phone: detail.data.phone ?? "", specialization: detail.data.specialization ?? "", bio: detail.data.bio ?? "" }); setEditOpen(true); }}>Редактировать</Button>
                ) : (
                  <Button onClick={() => void saveEdit()} loading={saving}>Сохранить изменения</Button>
                )}
              </>
            ) : (
              <Button variant="ghost" onClick={() => setDetailId(null)}>Закрыть</Button>
            )
          ) : undefined
        }
      >
        {detail.loading || !detail.data ? (
          <PageLoader />
        ) : editOpen ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ФИО" required className="sm:col-span-2"><input className="input" value={edit.fullName} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
            <Field label="Телефон"><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Специализация"><input className="input" value={edit.specialization} onChange={(e) => setEdit({ ...edit, specialization: e.target.value })} /></Field>
            <Field label="О преподавателе" className="sm:col-span-2"><textarea className="input min-h-[100px]" value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></Field>
          </div>
        ) : (
          <div className="space-y-5">
            {detail.data.bio && <p className="whitespace-pre-line text-sm text-muted">{detail.data.bio}</p>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Группы" value={detail.data.stats.groups} icon={<Users className="h-5 w-5" />} tone="primary" />
              <StatCard label="Ученики" value={detail.data.stats.students} icon={<GraduationCap className="h-5 w-5" />} tone="secondary" />
              <StatCard label="Занятия" value={detail.data.stats.sessions} hint={`посещаемость ${detail.data.stats.attendanceRate}%`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
              <StatCard label="Ждут проверки" value={detail.data.stats.pendingReviews} icon={<BookOpen className="h-5 w-5" />} tone={detail.data.stats.pendingReviews ? "warning" : "success"} />
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <SectionTitle title="Группы преподавателя" />
                {detail.data.groups.length === 0 ? (
                  <p className="text-sm text-muted">Групп пока нет.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.data.groups.map((g: any) => (
                      <Link key={g.id} href={`/groups/${g.id}`} onClick={() => setDetailId(null)} className="flex items-center justify-between gap-2 rounded-xl border border-line/12 px-3.5 py-2.5 transition-colors hover:border-primary/35">
                        <span className="min-w-0"><span className="block truncate text-sm font-medium">{g.name}</span><span className="block truncate text-xs text-muted">{g.course || "Курс не назначен"}</span></span>
                        <span className="shrink-0 text-xs text-muted">{g.members}/{g.capacity}{!g.is_active ? " · архив" : ""}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <SectionTitle title="Ближайшие занятия" />
                {detail.data.upcoming.length === 0 ? (
                  <p className="text-sm text-muted">Занятий не запланировано.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.data.upcoming.map((u: any) => (
                      <div key={u.id} className="rounded-xl border border-line/12 px-3.5 py-2.5">
                        <p className="truncate text-sm font-medium">{u.title}</p>
                        <p className="mt-0.5 text-xs text-muted">{fmtDateTime(u.starts_at)} · {u.group_name}{u.room ? ` · каб. ${u.room}` : ""}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div>
              <SectionTitle title="Последние проведённые занятия" />
              {detail.data.recent.length === 0 ? (
                <p className="text-sm text-muted">Занятий ещё не было.</p>
              ) : (
                <div className="divide-line">
                  {detail.data.recent.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0 truncate">{r.topic || "Занятие"} <span className="text-muted">· {r.group_name}</span></span>
                      <span className="shrink-0 text-xs text-muted">{fmtDateTime(r.starts_at)} · отмечено {r.marked}, присутствуют {r.present}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => !saving && setArchiveTarget(null)}
        onConfirm={doArchive}
        loading={saving}
        title="Архивировать преподавателя?"
        confirmLabel="Архивировать"
        message={archiveTarget ? `Преподаватель «${archiveTarget.full_name}» будет переведён в архив. Его группы останутся без преподавателя.` : ""}
      />
    </div>
  );
}
