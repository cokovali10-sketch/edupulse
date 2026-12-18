"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, GraduationCap, Layers, Plus, Users } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useToast } from "@/components/providers";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Modal, PageHeader, SectionTitle, TableSkeleton, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface CourseRow {
  id: number;
  title: string;
  description: string | null;
  level: string;
  color: string;
  is_published: number;
  modules: number;
  lessons: number;
  groups: number;
  students: number;
}

const LEVELS: Record<string, { label: string; tone: "success" | "warning" | "danger" }> = {
  Beginner: { label: "Начальный", tone: "success" },
  Intermediate: { label: "Средний", tone: "warning" },
  Advanced: { label: "Продвинутый", tone: "danger" },
};

const COLORS = ["#7867FF", "#36C8E8", "#35C98A", "#F5B942", "#A78BFA", "#F87171", "#F472B6"];

export default function CoursesPage() {
  const { can } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ items: CourseRow[] }>("/api/courses");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", description: "", level: "Beginner", color: "#7867FF", isPublished: true });
  const canManage = can("courses.manage");

  async function create() {
    setFormError(null);
    if (form.title.trim().length < 2) {
      setFormError("Укажите название курса");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/courses", { title: form.title, description: form.description || null, level: form.level, color: form.color, isPublished: form.isPublished });
      toast.success("Курс создан. Добавьте в него модули и уроки.");
      setOpen(false);
      setForm({ title: "", description: "", level: "Beginner", color: "#7867FF", isPublished: true });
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
        eyebrow="Обучение"
        title="Курсы"
        sub="Учебные программы центра: модули, уроки, XP за прохождение и группы, которые учатся по курсу."
        actions={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Создать курс</Button> : undefined}
      />

      {loading && !data ? (
        <Card><TableSkeleton rows={4} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Курсов пока нет" text={canManage ? "Создайте первый курс, добавьте модули и уроки — ученики увидят его в разделе «Курсы»." : "Опубликованных курсов пока нет."} action={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Создать курс</Button> : undefined} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((c) => {
            const lv = LEVELS[c.level] ?? { label: c.level, tone: "muted" as const };
            return (
              <Link key={c.id} href={`/courses/${c.id}`} className={cn("card card-hover relative block overflow-hidden p-5 sm:p-6", !c.is_published && "opacity-70")}>
                <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full opacity-25 blur-3xl" style={{ background: c.color }} />
                <div className="relative">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: c.color }}>
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {!c.is_published && <Badge tone="muted">Черновик</Badge>}
                      <Badge tone={lv.tone}>{lv.label}</Badge>
                    </div>
                  </div>
                  <h2 className="mt-4 font-display text-lg font-semibold">{c.title}</h2>
                  <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-muted">{c.description || "Описание курса пока не заполнено."}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-line/10 bg-ink/[0.025] p-3 text-center">
                    <div><p className="font-display text-lg font-bold">{c.modules}</p><p className="text-[11px] text-muted">модулей</p></div>
                    <div><p className="font-display text-lg font-bold">{c.lessons}</p><p className="text-[11px] text-muted">уроков</p></div>
                    <div><p className="font-display text-lg font-bold">{c.students}</p><p className="text-[11px] text-muted">учеников</p></div>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                    <Users className="h-3.5 w-3.5" /> {c.groups} групп · <Layers className="h-3.5 w-3.5" /> {c.modules ? "программа готова" : "программа не заполнена"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => !saving && setOpen(false)} title="Новый курс" size="lg" footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Отмена</Button><Button onClick={() => void create()} loading={saving}>Создать курс</Button></>}>
        <div className="space-y-4">
          <Field label="Название курса" required><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Python-разработка с нуля" /></Field>
          <Field label="Описание"><textarea className="input min-h-[100px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Чему научится ученик, какие проекты сделает" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Уровень сложности">
              <select className="input" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="Beginner">Начальный</option>
                <option value="Intermediate">Средний</option>
                <option value="Advanced">Продвинутый</option>
              </select>
            </Field>
            <Field label="Цвет курса">
              <div className="flex flex-wrap gap-2 pt-1">
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} className={cn("h-9 w-9 rounded-xl transition-all", form.color === c ? "ring-2 ring-white ring-offset-2 ring-offset-[rgb(var(--c-bg))]" : "opacity-70 hover:opacity-100")} style={{ background: c }} aria-label={`Цвет ${c}`} />
                ))}
              </div>
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
            Опубликовать сразу <span className="text-xs text-muted">(черновик виден только администраторам)</span>
          </label>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger" role="alert">{formError}</div>}
          <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4 text-xs leading-relaxed text-muted">
            <SectionTitle title={<span className="inline-flex items-center gap-1.5"><GraduationCap className="h-4 w-4 text-accent" /> Что дальше?</span>} />
            После создания откройте курс и добавьте модули с уроками. За завершение модуля ученик получает XP, а преподаватель может отметить модуль пройденным в карточке ученика.
          </div>
        </div>
      </Modal>
    </div>
  );
}
