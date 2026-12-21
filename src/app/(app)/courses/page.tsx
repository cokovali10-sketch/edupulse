"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, GraduationCap, Layers, Plus, Search, Users } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useI18n } from "@/components/providers";
import { useMe } from "@/lib/me";
import { resolveCourseCover } from "@/lib/media";
import { useToast } from "@/components/providers";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Modal, PageHeader, SafeImage, SectionTitle, Select, TableSkeleton, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface CourseRow {
  id: number;
  title: string;
  description: string | null;
  level: string;
  color: string;
  cover_url?: string | null;
  duration_hours?: number | null;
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
  const { locale } = useI18n();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ items: CourseRow[] }>("/api/courses");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [form, setForm] = useState({ title: "", description: "", level: "Beginner", color: "#8B5CF6", coverUrl: "", durationHours: "", isPublished: true });
  const canManage = can("courses.manage");

  async function create() {
    setFormError(null);
    if (form.title.trim().length < 2) {
      setFormError("Укажите название курса");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/courses", {
        title: form.title,
        description: form.description || null,
        level: form.level,
        color: form.color,
        coverUrl: form.coverUrl || null,
        durationHours: form.durationHours ? Number(form.durationHours) : null,
        isPublished: form.isPublished,
      });
      toast.success("Курс создан. Добавьте в него модули и уроки.");
      setOpen(false);
      setForm({ title: "", description: "", level: "Beginner", color: "#8B5CF6", coverUrl: "", durationHours: "", isPublished: true });
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  const filtered = (data?.items ?? []).filter((c) => {
    if (levelFilter && c.level !== levelFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return c.title.toLowerCase().includes(q) || (c.description || "").toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Оқыту" : locale === "en" ? "Learning" : "Обучение"}
        title={locale === "kz" ? "Курстар" : locale === "en" ? "Courses" : "Курсы"}
        sub="Учебные программы центра: модули, уроки, XP за прохождение и группы, которые учатся по курсу."
        actions={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Создать курс</Button> : undefined}
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              placeholder="Поиск курса по названию или описанию…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="sm:w-52" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="">Все уровни</option>
            <option value="Beginner">Начальный</option>
            <option value="Intermediate">Средний</option>
            <option value="Advanced">Продвинутый</option>
          </Select>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={4} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Курсов не найдено" text={canManage ? "Измените фильтры или создайте новый курс." : "Опубликованных курсов пока нет."} action={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setFormError(null); setOpen(true); }}>Создать курс</Button> : undefined} />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c, idx) => {
            const lv = LEVELS[c.level] ?? { label: c.level, tone: "muted" as const };
            const cover = resolveCourseCover(c.title, c.cover_url, idx);
            return (
              <Link key={c.id} href={`/courses/${c.id}`} className={cn("card card-hover group flex flex-col overflow-hidden", !c.is_published && "opacity-75")}>
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <SafeImage src={cover.url} alt={cover.alt} fallbackColor={c.color} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
                  <div className="absolute right-3 top-3 flex flex-wrap gap-1.5">
                    {!c.is_published && <Badge tone="muted">Черновик</Badge>}
                    <Badge tone={lv.tone}>{lv.label}</Badge>
                  </div>
                  <span className="absolute bottom-3 left-4 flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg" style={{ background: c.color }}>
                    <BookOpen className="h-5 w-5" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5 pt-3">
                  <h2 className="font-display text-lg font-semibold group-hover:text-accent transition-colors">{c.title}</h2>
                  <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-muted">{c.description || "Описание курса пока не заполнено."}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border/70 bg-bg-alt/60 p-3 text-center">
                    <div><p className="font-display text-lg font-bold">{c.modules}</p><p className="text-[11px] text-muted">модулей</p></div>
                    <div><p className="font-display text-lg font-bold">{c.lessons}</p><p className="text-[11px] text-muted">уроков</p></div>
                    <div><p className="font-display text-lg font-bold">{c.students}</p><p className="text-[11px] text-muted">учеников</p></div>
                  </div>
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {c.groups} групп</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1"><Layers className="h-3.5 w-3.5" /> {c.modules ? "программа готова" : "без модулей"}</span>
                    {c.duration_hours ? <span className="inline-flex items-center gap-1">· <Clock className="h-3.5 w-3.5" /> {c.duration_hours} ч</span> : null}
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Обложка (URL, необязательно)">
              <input className="input" value={form.coverUrl} onChange={(e) => setForm({ ...form, coverUrl: e.target.value })} placeholder="https://..." />
            </Field>
            <Field label="Длительность (часов)">
              <input className="input" type="number" min={1} max={2000} value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: e.target.value })} placeholder="36" />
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
