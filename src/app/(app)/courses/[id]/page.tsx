"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronDown, Clock, FileText, GraduationCap, Pencil, Plus, Trash2, Users } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { resolveCourseCover } from "@/lib/media";
import { useToast } from "@/components/providers";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader, ProgressBar, SafeImage, SectionTitle, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const LEVELS: Record<string, string> = { Beginner: "Начальный", Intermediate: "Средний", Advanced: "Продвинутый" };

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { can, role } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>(`/api/courses/${id}`);
  const canManage = can("courses.manage");
  const canComplete = can("xp.award") && (role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER");
  const students = useApi<{ items: any[] }>(canComplete ? "/api/students?page=1&size=100" : null);
  const [openModules, setOpenModules] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ title: "", description: "", level: "Beginner", isPublished: true });
  const [modOpen, setModOpen] = useState(false);
  const [modForm, setModForm] = useState({ title: "", description: "", xpReward: 50 });
  const [lessonFor, setLessonFor] = useState<any | null>(null);
  const [lessonForm, setLessonForm] = useState({ title: "", content: "", durationMin: 45 });
  const [completeFor, setCompleteFor] = useState<any | null>(null);
  const [completeStudent, setCompleteStudent] = useState("");
  const [confirmDel, setConfirmDel] = useState<{ kind: "course" | "module" | "lesson"; id: number; label: string } | null>(null);

  if (loading && !data) return <PageLoader label="Загружаем курс…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const totalXp = (data.modules ?? []).reduce((a: number, m: any) => a + m.xp_reward, 0);
  const totalLessons = (data.modules ?? []).reduce((a: number, m: any) => a + m.lessons.length, 0);

  async function saveCourse() {
    setBusy(true);
    try {
      await api.patch(`/api/courses/${id}`, { title: edit.title, description: edit.description || null, level: edit.level, isPublished: edit.isPublished });
      toast.success("Курс обновлён");
      setEditOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function runDelete() {
    if (!confirmDel) return;
    setBusy(true);
    try {
      if (confirmDel.kind === "course") {
        await api.del(`/api/courses/${id}`);
        toast.success("Курс удалён");
        router.replace("/courses");
      } else if (confirmDel.kind === "module") {
        await api.del(`/api/modules/${confirmDel.id}`);
        toast.success("Модуль удалён");
        reload();
      } else {
        await api.del(`/api/lessons/${confirmDel.id}`);
        toast.success("Урок удалён");
        reload();
      }
      setConfirmDel(null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function deleteCourse() {
    setConfirmDel({ kind: "course", id, label: `Удалить курс «${data.title}»? Это действие необратимо.` });
  }

  async function addModule() {
    if (modForm.title.trim().length < 2) return;
    setBusy(true);
    try {
      await api.post(`/api/courses/${id}/modules`, { title: modForm.title, description: modForm.description || null, xpReward: Number(modForm.xpReward) || 50 });
      toast.success("Модуль добавлен");
      setModOpen(false);
      setModForm({ title: "", description: "", xpReward: 50 });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function deleteModule(m: any) {
    setConfirmDel({ kind: "module", id: m.id, label: `Удалить модуль «${m.title}» вместе с уроками?` });
  }

  async function addLesson() {
    if (!lessonFor || lessonForm.title.trim().length < 2) return;
    setBusy(true);
    try {
      await api.post(`/api/modules/${lessonFor.id}/lessons`, { title: lessonForm.title, content: lessonForm.content || null, durationMin: Number(lessonForm.durationMin) || 45 });
      toast.success("Урок добавлен");
      setLessonFor(null);
      setLessonForm({ title: "", content: "", durationMin: 45 });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function deleteLesson(l: any) {
    setConfirmDel({ kind: "lesson", id: l.id, label: `Удалить урок «${l.title}»?` });
  }

  async function completeModule() {
    if (!completeFor || !completeStudent) return;
    setBusy(true);
    try {
      const res = await api.post<any>(`/api/modules/${completeFor.id}/complete`, { studentId: Number(completeStudent) });
      toast.success(res.xpAwarded ? `Модуль завершён, начислено +${res.xpAwarded} XP` : "Модуль отмечен завершённым");
      setCompleteFor(null);
      setCompleteStudent("");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const completedSet = new Set<number>(data.completedModuleIds ?? []);
  const cover = resolveCourseCover(data.title, data.cover_url, 0);
  const studentPct = data.modules.length ? Math.round((completedSet.size / data.modules.length) * 100) : 0;

  return (
    <div className="animate-fade-up">
      <Link href="/courses" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Все курсы
      </Link>

      <Card padded={false} className="relative mb-5 overflow-hidden">
        <div className="relative h-36 w-full overflow-hidden sm:h-44">
          <SafeImage src={cover.url} alt={cover.alt} fallbackColor={data.color} className="h-full w-full" priority />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/55 to-transparent" />
        </div>
        <div className="relative -mt-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg ring-4 ring-surface" style={{ background: data.color }}>
            <BookOpen className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{data.title}</h1>
              <Badge tone="accent">{LEVELS[data.level] ?? data.level}</Badge>
              {data.is_published ? <Badge tone="success">Опубликован</Badge> : <Badge tone="muted">Черновик</Badge>}
              {data.duration_hours ? <Badge tone="primary">{data.duration_hours} ч</Badge> : null}
            </div>
            <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-muted">{data.description || "Описание курса пока не заполнено."}</p>
            {role === "STUDENT" && data.modules.length > 0 && (
              <div className="mt-4 max-w-md space-y-1.5">
                <div className="flex justify-between text-xs text-muted">
                  <span>Ваш прогресс по курсу</span>
                  <span className="font-semibold text-ink">{completedSet.size}/{data.modules.length} ({studentPct}%)</span>
                </div>
                <ProgressBar value={studentPct} tone="success" />
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
              <span className="rounded-lg bg-ink/[0.04] px-2.5 py-1.5">{data.modules.length} модулей</span>
              <span className="rounded-lg bg-ink/[0.04] px-2.5 py-1.5">{totalLessons} уроков</span>
              <span className="rounded-lg bg-ink/[0.04] px-2.5 py-1.5">до {totalXp} XP за модули</span>
              <span className="rounded-lg bg-ink/[0.04] px-2.5 py-1.5">{data.groups.length} групп</span>
            </div>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2 no-print">
              <Button
                variant="secondary"
                icon={<Pencil className="h-4 w-4" />}
                onClick={() => {
                  setEdit({ title: data.title, description: data.description ?? "", level: data.level, isPublished: Boolean(data.is_published) });
                  setEditOpen(true);
                }}
              >
                Редактировать
              </Button>
              <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => void deleteCourse()}>
                Удалить
              </Button>
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div>
          <SectionTitle
            title="Программа курса"
            sub="Модули и уроки. Завершение модуля приносит ученику XP."
            action={canManage ? <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setModOpen(true)}>Модуль</Button> : undefined}
          />
          {data.modules.length === 0 ? (
            <Card>
              <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="Программа пока пуста" text={canManage ? "Добавьте первый модуль, затем уроки внутри него." : "Преподаватель ещё наполняет программу курса."} action={canManage ? <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setModOpen(true)}>Добавить модуль</Button> : undefined} />
            </Card>
          ) : (
            <div className="space-y-3">
              {data.modules.map((m: any, idx: number) => {
                const open = openModules[m.id] ?? idx === 0;
                return (
                  <Card key={m.id} padded={false} className="overflow-hidden">
                    <button type="button" className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-ink/[0.025] sm:px-5" onClick={() => setOpenModules((o) => ({ ...o, [m.id]: !open }))} aria-expanded={open}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 font-display text-sm font-bold text-accent">{idx + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{m.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {m.lessons.length} уроков · +{m.xp_reward} XP {m.description ? `· ${m.description}` : ""}
                        </span>
                      </span>
                      <Badge tone={completedSet.has(m.id) ? "success" : "primary"}>{completedSet.has(m.id) ? "Пройден" : `+${m.xp_reward} XP`}</Badge>
                      <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
                    </button>
                    {open && (
                      <div className="border-t border-line/10 px-4 py-4 sm:px-5">
                        {m.lessons.length === 0 ? (
                          <p className="text-sm text-muted">В модуле пока нет уроков.</p>
                        ) : (
                          <ol className="space-y-2">
                            {m.lessons.map((l: any, li: number) => (
                              <li key={l.id} className="rounded-xl border border-line/10 bg-ink/[0.02] px-3.5 py-3">
                                <div className="flex items-start gap-3">
                                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-ink/[0.06] text-[11px] font-semibold text-muted">{li + 1}</span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium">{l.title}</p>
                                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted"><Clock className="h-3 w-3" /> {l.duration_min} мин</p>
                                    {l.content && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{l.content}</p>}
                                  </div>
                                  {canManage && (
                                    <button className="btn-icon h-7 w-7 text-muted hover:text-danger" onClick={() => void deleteLesson(l)} aria-label={`Удалить урок ${l.title}`} title="Удалить урок">
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                        {(canManage || canComplete) && (
                          <div className="mt-4 flex flex-wrap gap-2">
                            {canManage && (
                              <Button variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setLessonFor(m); setLessonForm({ title: "", content: "", durationMin: 45 }); }}>
                                Добавить урок
                              </Button>
                            )}
                            {canComplete && (
                              <Button variant="secondary" size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => { setCompleteFor(m); setCompleteStudent(""); }}>
                                Отметить модуль пройденным
                              </Button>
                            )}
                            {canManage && (
                              <Button variant="ghost" size="sm" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => void deleteModule(m)}>
                                Удалить модуль
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <SectionTitle title="Группы на курсе" />
            {data.groups.length === 0 ? (
              <p className="text-sm text-muted">Курс пока не назначен ни одной группе.</p>
            ) : (
              <div className="space-y-2">
                {data.groups.map((g: any) => (
                  <Link key={g.id} href={`/groups/${g.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line/10 px-3 py-2.5 transition-colors hover:border-primary/35">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{g.name}</span>
                      <span className="block truncate text-xs text-muted">{g.teacher || "Преподаватель не назначен"}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><Users className="h-3.5 w-3.5" />{g.members}</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <SectionTitle title="Как это работает" />
            <ul className="space-y-3 text-sm text-muted">
              <li className="flex gap-2.5"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Уроки содержат теорию и материалы для самостоятельного изучения.</li>
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> Когда преподаватель отмечает модуль пройденным, ученик получает XP из реестра без двойного начисления.</li>
              <li className="flex gap-2.5"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-secondary" /> XP влияет на уровень, рейтинг и достижения.</li>
            </ul>
          </Card>
        </div>
      </div>

      {/* Edit course */}
      <Modal open={editOpen} onClose={() => !busy && setEditOpen(false)} title="Редактировать курс" size="lg" footer={<><Button variant="ghost" onClick={() => setEditOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void saveCourse()} loading={busy}>Сохранить</Button></>}>
        <div className="space-y-4">
          <Field label="Название" required><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
          <Field label="Описание"><textarea className="input min-h-[110px]" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Уровень">
              <select className="input" value={edit.level} onChange={(e) => setEdit({ ...edit, level: e.target.value })}>
                <option value="Beginner">Начальный</option>
                <option value="Intermediate">Средний</option>
                <option value="Advanced">Продвинутый</option>
              </select>
            </Field>
            <label className="flex items-end gap-2.5 pb-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={edit.isPublished} onChange={(e) => setEdit({ ...edit, isPublished: e.target.checked })} />
              Опубликован
            </label>
          </div>
        </div>
      </Modal>

      {/* Add module */}
      <Modal open={modOpen} onClose={() => !busy && setModOpen(false)} title="Новый модуль" footer={<><Button variant="ghost" onClick={() => setModOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void addModule()} loading={busy} disabled={modForm.title.trim().length < 2}>Добавить</Button></>}>
        <div className="space-y-4">
          <Field label="Название модуля" required><input className="input" value={modForm.title} onChange={(e) => setModForm({ ...modForm, title: e.target.value })} placeholder="Основы синтаксиса Python" /></Field>
          <Field label="Краткое описание"><input className="input" value={modForm.description} onChange={(e) => setModForm({ ...modForm, description: e.target.value })} placeholder="Что изучит ученик" /></Field>
          <Field label="XP за завершение модуля" hint="От 0 до 500 XP"><input className="input" type="number" min={0} max={500} value={modForm.xpReward} onChange={(e) => setModForm({ ...modForm, xpReward: Number(e.target.value) })} /></Field>
        </div>
      </Modal>

      {/* Add lesson */}
      <Modal open={lessonFor !== null} onClose={() => !busy && setLessonFor(null)} title={`Новый урок · ${lessonFor?.title ?? ""}`} size="lg" footer={<><Button variant="ghost" onClick={() => setLessonFor(null)} disabled={busy}>Отмена</Button><Button onClick={() => void addLesson()} loading={busy} disabled={lessonForm.title.trim().length < 2}>Добавить урок</Button></>}>
        <div className="space-y-4">
          <Field label="Название урока" required><input className="input" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} placeholder="Переменные и типы данных" /></Field>
          <Field label="Материал урока"><textarea className="input min-h-[160px]" value={lessonForm.content} onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })} placeholder="Теория, примеры кода, ссылки на дополнительные материалы" /></Field>
          <Field label="Длительность, минут"><input className="input" type="number" min={5} max={600} value={lessonForm.durationMin} onChange={(e) => setLessonForm({ ...lessonForm, durationMin: Number(e.target.value) })} /></Field>
        </div>
      </Modal>

      {/* Complete module */}
      <Modal open={completeFor !== null} onClose={() => !busy && setCompleteFor(null)} title={`Модуль пройден · ${completeFor?.title ?? ""}`} subtitle="XP начисляется один раз; повторное завершение невозможно" footer={<><Button variant="ghost" onClick={() => setCompleteFor(null)} disabled={busy}>Отмена</Button><Button onClick={() => void completeModule()} loading={busy} disabled={!completeStudent} icon={<CheckCircle2 className="h-4 w-4" />}>Завершить и начислить XP</Button></>}>
        <Field label="Ученик" required>
          <select className="input" value={completeStudent} onChange={(e) => setCompleteStudent(e.target.value)}>
            <option value="">Выберите ученика…</option>
            {(students.data?.items ?? []).map((s: any) => (
              <option key={s.id} value={s.id}>{s.full_name}{s.grade ? ` · ${s.grade}` : ""}</option>
            ))}
          </select>
        </Field>
        <p className="mt-3 text-xs text-muted">Ученик получит +{completeFor?.xp_reward ?? 0} XP, после чего будут пересчитаны достижения.</p>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDel)}
        onClose={() => !busy && setConfirmDel(null)}
        onConfirm={runDelete}
        loading={busy}
        title="Подтвердите удаление"
        confirmLabel="Удалить"
        message={confirmDel?.label ?? ""}
      />
    </div>
  );
}
