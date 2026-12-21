"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Plus, Search, Users } from "lucide-react";
import { api, errMsg, fmtDateTime } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Modal, PageHeader, ProgressBar, SectionTitle, Select, TableSkeleton, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface GroupRow {
  id: number;
  name: string;
  capacity: number;
  is_active: number;
  course: string | null;
  course_color: string | null;
  teacher: string | null;
  branch: string | null;
  members: number;
  next_at: string | null;
}

export default function GroupsPage() {
  const { can, role } = useMe();
  const toast = useToast();
  const { locale } = useI18n();
  const { data, error, loading, reload } = useApi<{ items: GroupRow[] }>("/api/groups");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState({ name: "", courseId: "", teacherId: "", branchId: "", capacity: 12 });
  const courses = useApi<{ items: any[] }>(can("courses.view") ? "/api/courses" : null);
  const teachers = useApi<{ items: any[] }>(can("teachers.manage") ? "/api/teachers" : null);
  const branches = useApi<{ items: any[] }>(can("settings.manage") ? "/api/branches" : null);

  const canManage = can("groups.manage");

  const filtered = (data?.items ?? []).filter((g) => {
    if (!showArchived && !g.is_active) return false;
    if (courseFilter && (g.course || "") !== courseFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return g.name.toLowerCase().includes(q) || (g.course || "").toLowerCase().includes(q) || (g.teacher || "").toLowerCase().includes(q);
    }
    return true;
  });
  const courseNames = [...new Set((data?.items ?? []).map((g) => g.course).filter(Boolean) as string[])];

  async function create() {
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError("Укажите название группы (минимум 2 символа)");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/groups", {
        name: form.name,
        courseId: form.courseId ? Number(form.courseId) : null,
        teacherId: form.teacherId ? Number(form.teacherId) : null,
        branchId: form.branchId ? Number(form.branchId) : null,
        capacity: Number(form.capacity) || 12,
      });
      toast.success("Группа создана");
      setOpen(false);
      setForm({ name: "", courseId: "", teacherId: "", branchId: "", capacity: 12 });
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Оқыту" : locale === "en" ? "Learning" : "Обучение"}
        title={
          role === "STUDENT" || role === "PARENT"
            ? locale === "kz" ? "Оқу топтары" : locale === "en" ? "Study Groups" : "Учебные группы"
            : locale === "kz" ? "Топтар" : locale === "en" ? "Groups" : "Группы"
        }
        sub={role === "TEACHER" ? "Только ваши группы: состав, расписание и успеваемость." : "Учебные группы центра: курс, преподаватель, заполненность и ближайшее занятие."}
        actions={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Создать группу</Button> : undefined}
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="Поиск группы, курса или преподавателя…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {courseNames.length > 0 && (
            <Select className="sm:w-52" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">Все курсы</option>
              {courseNames.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          )}
          <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Архив
          </label>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={5} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="h-5 w-5" />} title="Групп не найдено" text={canManage ? "Измените фильтры или создайте новую группу." : "Вас ещё не добавили в группы."} action={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Создать группу</Button> : undefined} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`} className={cn("card card-hover card-pad block", !g.is_active && "opacity-60")}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: g.course_color || "#7867FF" }}>
                  <Users className="h-5 w-5" />
                </span>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {!g.is_active && <Badge tone="muted">Архив</Badge>}
                  <Badge tone={g.members >= g.capacity ? "warning" : "muted"}>{g.members}/{g.capacity}</Badge>
                </div>
              </div>
              <h2 className="mt-4 font-display text-lg font-semibold">{g.name}</h2>
              <p className="mt-1 truncate text-sm text-muted">{g.course || "Курс не назначен"}</p>
              <p className="mt-0.5 truncate text-xs text-muted">{g.teacher || "Преподаватель не назначен"}{g.branch ? ` · ${g.branch}` : ""}</p>
              <ProgressBar className="mt-4" value={g.capacity ? Math.min(100, Math.round((g.members / g.capacity) * 100)) : 0} tone={g.members >= g.capacity ? "warning" : "primary"} />
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                <CalendarDays className="h-3.5 w-3.5" /> {g.next_at ? `Ближайшее занятие: ${fmtDateTime(g.next_at)}` : "Занятия не запланированы"}
              </p>
            </Link>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => !saving && setOpen(false)} title="Новая группа" size="lg" footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Отмена</Button><Button onClick={() => void create()} loading={saving}>Создать группу</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название группы" required className="sm:col-span-2"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Python-разработка · группа 101" /></Field>
          <Field label="Курс">
            <select className="input" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              <option value="">Не выбран</option>
              {(courses.data?.items ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
          <Field label="Преподаватель">
            <select className="input" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
              <option value="">Не назначен</option>
              {(teachers.data?.items ?? []).filter((t: any) => t.is_active).map((t: any) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </Field>
          <Field label="Филиал">
            <select className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              <option value="">Не выбран</option>
              {(branches.data?.items ?? []).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Вместимость" hint="От 1 до 200 учеников">
            <input className="input" type="number" min={1} max={200} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
          </Field>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
          {(!teachers.data || teachers.data.items.length === 0) && (
            <p className="text-xs text-muted sm:col-span-2">Совет: чтобы планировать занятия, группе нужен преподаватель. Добавьте его в разделе «Преподаватели».</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
