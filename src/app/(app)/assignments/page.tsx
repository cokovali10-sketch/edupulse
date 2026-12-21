"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtRelative, toLocalInput } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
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

const SUB_STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "muted" | "secondary" }> = {
  SUBMITTED: { label: "На проверке", tone: "warning" },
  REVIEWED: { label: "Проверено", tone: "success" },
  RETURNED: { label: "На доработке", tone: "danger" },
};

export default function AssignmentsPage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем задания…" />}>
      <AssignmentsInner />
    </Suspense>
  );
}

function AssignmentsInner() {
  const { role, can, loading: meLoading } = useMe();
  const isStaff = role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER";
  if (meLoading) return <PageLoader label="Загружаем задания…" />;
  return isStaff ? <StaffAssignments canManage={can("assignments.manage")} canReview={can("assignments.review")} /> : <StudentAssignments isStudent={role === "STUDENT"} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// Staff
// ─────────────────────────────────────────────────────────────────────────────

function StaffAssignments({ canManage, canReview }: { canManage: boolean; canReview: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { locale } = useI18n();
  const [groupId, setGroupId] = useState("");
  const url = `/api/assignments${groupId ? `?groupId=${groupId}` : ""}`;
  const { data, error, loading, reload } = useApi<{ items: any[] }>(url);
  const groups = useApi<{ items: any[] }>("/api/groups");
  const [openId, setOpenId] = useState<number | null>(Number(params.get("assignment") || params.get("open")) || null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const emptyForm = { groupId: "", title: "", description: "", resourceUrl: "", dueAt: "", xpReward: 20, isPublished: true };
  const [form, setForm] = useState(emptyForm);
  const [edit, setEdit] = useState({ id: 0, title: "", description: "", resourceUrl: "", dueAt: "", xpReward: 20, isPublished: true });

  useEffect(() => {
    const q = Number(params.get("assignment") || params.get("open")) || null;
    setOpenId(q);
  }, [params]);

  const open = useCallback(
    (id: number | null) => {
      setOpenId(id);
      router.replace(id ? `/assignments?assignment=${id}` : "/assignments");
    },
    [router],
  );

  const detail = useApi<any>(openId ? `/api/assignments/${openId}` : null);

  async function create() {
    setFormError(null);
    if (!form.groupId || form.title.trim().length < 2) {
      setFormError("Выберите группу и укажите название задания");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post<{ id: number }>("/api/assignments", {
        groupId: Number(form.groupId),
        title: form.title,
        description: form.description || null,
        resourceUrl: form.resourceUrl || null,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
        xpReward: Number(form.xpReward) || 0,
        isPublished: form.isPublished,
      });
      toast.success("Задание создано. Ученики группы получили уведомления.");
      setCreateOpen(false);
      setForm(emptyForm);
      reload();
      open(res.id);
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    const a = detail.data?.assignment;
    if (!a) return;
    setEdit({
      id: a.id,
      title: a.title,
      description: a.description ?? "",
      resourceUrl: a.resource_url ?? "",
      dueAt: a.due_at ? toLocalInput(a.due_at) : "",
      xpReward: a.xp_reward,
      isPublished: Boolean(a.is_published),
    });
    setEditOpen(true);
  }

  async function saveEdit() {
    setBusy(true);
    try {
      await api.patch(`/api/assignments/${edit.id}`, {
        title: edit.title,
        description: edit.description || null,
        resourceUrl: edit.resourceUrl || null,
        dueAt: edit.dueAt ? new Date(edit.dueAt).toISOString() : null,
        xpReward: Number(edit.xpReward) || 0,
        isPublished: edit.isPublished,
      });
      toast.success("Задание обновлено");
      setEditOpen(false);
      detail.reload();
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const a = detail.data?.assignment;
    if (!a) return;
    setBusy(true);
    try {
      await api.del(`/api/assignments/${a.id}`);
      toast.success("Задание удалено");
      setConfirmDelete(false);
      setEditOpen(false);
      open(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Оқыту" : locale === "en" ? "Learning" : "Обучение"}
        title={locale === "kz" ? "Тапсырмалар" : locale === "en" ? "Assignments" : "Задания"}
        sub="Домашние и практические задания групп: дедлайны, сданные решения и проверка. XP начисляется один раз при зачёте."
        actions={
          canManage ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setForm(emptyForm); setFormError(null); if (groupId) setForm((f) => ({ ...f, groupId })); setCreateOpen(true); }}>
              Создать задание
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <Select className="sm:w-72" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Фильтр по группе">
            <option value="">Все доступные группы</option>
            {(groups.data?.items ?? []).map((g: any) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted">Преподаватель видит и проверяет задания только своих групп.</p>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={5} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title="Заданий пока нет"
            text={canManage ? "Создайте первое задание для группы — ученики увидят его в личном кабинете и получат уведомление." : "В ваших группах пока нет заданий."}
            action={canManage ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setForm(emptyForm); setCreateOpen(true); }}>Создать задание</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.items.map((a) => {
            const pending = Math.max(0, a.submitted - a.reviewed);
            const pct = a.members ? Math.min(100, Math.round((a.submitted / a.members) * 100)) : 0;
            return (
              <button key={a.id} type="button" onClick={() => open(a.id)} className={cn("card card-hover card-pad text-left", !a.is_published && "opacity-70")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink/[0.05] px-2 py-0.5 text-[11px] text-muted">
                        <span className="h-2 w-2 rounded-full" style={{ background: a.course_color || "#7867FF" }} />
                        {a.group_name}
                      </span>
                      {!a.is_published && <Badge tone="muted">Черновик</Badge>}
                      {pending > 0 && <Badge tone="warning">Ждут проверки: {pending}</Badge>}
                    </div>
                    <h2 className="mt-2.5 font-display text-lg font-semibold leading-snug">{a.title}</h2>
                    {a.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{a.description}</p>}
                  </div>
                  <Badge tone="primary">+{a.xp_reward} XP</Badge>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                    <span>Сдали {a.submitted} из {a.members}</span>
                    <span>Проверено {a.reviewed}</span>
                  </div>
                  <ProgressBar value={pct} tone={pct >= 80 ? "success" : pct >= 40 ? "primary" : "warning"} />
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {a.due_at ? `Дедлайн: ${fmtDateTime(a.due_at)}` : "Без дедлайна"}
                  </span>
                  {a.due_at && new Date(a.due_at).getTime() < Date.now() && a.submitted < a.members && <span className="text-danger">срок истёк</span>}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Create */}
      <Modal
        open={createOpen}
        onClose={() => !busy && setCreateOpen(false)}
        title="Новое задание"
        subtitle="Ученики группы сразу получат уведомление"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={busy}>Отмена</Button>
            <Button onClick={() => void create()} loading={busy}>Создать задание</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Группа" required className="sm:col-span-2">
            <select className="input" value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              <option value="">Выберите группу…</option>
              {(groups.data?.items ?? []).filter((g: any) => g.is_active).map((g: any) => (
                <option key={g.id} value={g.id}>{g.name}{g.teacher ? ` · ${g.teacher}` : " · без преподавателя"}</option>
              ))}
            </select>
          </Field>
          <Field label="Название задания" required className="sm:col-span-2">
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Например, Телеграм-бот на Python" maxLength={200} />
          </Field>
          <Field label="Описание и критерии" className="sm:col-span-2">
            <textarea className="input min-h-[120px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Что нужно сделать, какие требования к решению, как оформить сдачу" maxLength={5000} />
          </Field>
          <Field label="Дедлайн" hint="По местному времени вашего устройства">
            <input className="input" type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
          </Field>
          <Field label="XP за проверенное задание" hint="0–500 XP, начисляется один раз">
            <input className="input" type="number" min={0} max={500} value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: Number(e.target.value) })} />
          </Field>
          <Field label="Ссылка на материалы (необязательно)" className="sm:col-span-2">
            <input className="input" value={form.resourceUrl} onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })} placeholder="https://..." />
          </Field>
          <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
            Опубликовать сразу
          </label>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
        </div>
      </Modal>

      {/* Detail / review */}
      <Modal
        open={openId !== null}
        onClose={() => { setOpenId(null); setEditOpen(false); router.replace("/assignments"); }}
        title={detail.data?.assignment?.title ?? "Задание"}
        subtitle={detail.data?.assignment ? `${detail.data.assignment.group_name}${detail.data.assignment.due_at ? ` · дедлайн ${fmtDateTime(detail.data.assignment.due_at)}` : " · без дедлайна"} · +${detail.data.assignment.xp_reward} XP` : undefined}
        size="xl"
        footer={
          detail.data?.assignment && canManage && !editOpen ? (
            <>
              <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)} disabled={busy}>Удалить</Button>
              <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={startEdit}>Редактировать</Button>
              <Button variant="ghost" onClick={() => { setOpenId(null); router.replace("/assignments"); }}>Закрыть</Button>
            </>
          ) : editOpen ? (
            <>
              <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={busy}>Отмена</Button>
              <Button onClick={() => void saveEdit()} loading={busy}>Сохранить изменения</Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => { setOpenId(null); router.replace("/assignments"); }}>Закрыть</Button>
          )
        }
      >
        {detail.loading && !detail.data ? (
          <PageLoader />
        ) : detail.error && !detail.data ? (
          <ErrorState message={detail.error} onRetry={detail.reload} />
        ) : detail.data && editOpen ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Название" required className="sm:col-span-2"><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Описание" className="sm:col-span-2"><textarea className="input min-h-[140px]" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Field label="Дедлайн"><input className="input" type="datetime-local" value={edit.dueAt} onChange={(e) => setEdit({ ...edit, dueAt: e.target.value })} /></Field>
            <Field label="XP за выполнение"><input className="input" type="number" min={0} max={500} value={edit.xpReward} onChange={(e) => setEdit({ ...edit, xpReward: Number(e.target.value) })} /></Field>
            <Field label="Ссылка на материалы" className="sm:col-span-2"><input className="input" value={edit.resourceUrl} onChange={(e) => setEdit({ ...edit, resourceUrl: e.target.value })} placeholder="https://..." /></Field>
            <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
              <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={edit.isPublished} onChange={(e) => setEdit({ ...edit, isPublished: e.target.checked })} />
              Опубликовано <span className="text-xs text-muted">(черновик виден только сотрудникам)</span>
            </label>
          </div>
        ) : detail.data ? (
          <DetailBody detail={detail.data} canManage={canManage} canReview={canReview} onChanged={() => { detail.reload(); reload(); }} />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => !busy && setConfirmDelete(false)}
        onConfirm={remove}
        loading={busy}
        title="Удалить задание?"
        confirmLabel="Удалить"
        message={`Удалить задание «${detail.data?.assignment?.title ?? ""}» вместе со всеми решениями учеников?`}
      />
    </div>
  );
}

function DetailBody({ detail, canManage, canReview, onChanged }: { detail: any; canManage: boolean; canReview: boolean; onChanged: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const a = detail.assignment;
  const subs: any[] = detail.submissions ?? [];
  const submitted = subs.filter((s) => s.status === "SUBMITTED");
  const notSubmitted = subs.filter((s) => !s.status);
  const reviewed = subs.filter((s) => s.status === "REVIEWED" || s.status === "RETURNED");
  const [filter, setFilter] = useState<"all" | "pending" | "reviewed" | "none">("all");
  const shown = filter === "all" ? subs : filter === "pending" ? submitted : filter === "reviewed" ? reviewed : notSubmitted;

  return (
    <div className="space-y-5">
      {a.description && <p className="whitespace-pre-line rounded-2xl border border-line/10 bg-ink/[0.025] p-4 text-sm leading-relaxed text-muted">{a.description}</p>}
      {a.resource_url && (
        <a href={a.resource_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 text-sm">
          <ExternalLink className="h-3.5 w-3.5" /> Материалы к заданию
        </a>
      )}
      {!a.is_published && <p className="rounded-xl border border-warning/25 bg-warning/10 px-3.5 py-2.5 text-sm text-warning">Задание в черновике — ученики его не видят.</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Учеников в группе" value={subs.length} icon={<Users className="h-5 w-5" />} tone="primary" />
        <StatCard label="Сдали" value={subs.filter((s) => s.status).length} icon={<Send className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Ждут проверки" value={submitted.length} icon={<CircleDashed className="h-5 w-5" />} tone={submitted.length ? "warning" : "success"} />
        <StatCard label="Проверено" value={reviewed.filter((s) => s.status === "REVIEWED").length} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {([
          ["all", `Все (${subs.length})`],
          ["pending", `На проверке (${submitted.length})`],
          ["reviewed", `Проверенные (${reviewed.length})`],
          ["none", `Не сдали (${notSubmitted.length})`],
        ] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={cn("rounded-xl border px-3 py-1.5 text-xs font-medium transition-all", filter === k ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="В этой категории учеников нет" />
      ) : (
        <div className="space-y-3">
          {shown.map((s) => (
            <SubmissionRow key={s.student_id} sub={s} assignment={a} canReview={canReview} onChanged={onChanged} />
          ))}
        </div>
      )}
      {!canReview && canManage && <p className="text-xs text-muted">Проверять решения могут преподаватели и администраторы с правом «Проверка заданий».</p>}
    </div>
  );
}

function SubmissionRow({ sub, assignment, canReview, onChanged }: { sub: any; assignment: any; canReview: boolean; onChanged: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const [score, setScore] = useState<string>(sub.score !== null && sub.score !== undefined ? String(sub.score) : "100");
  const [feedback, setFeedback] = useState<string>(sub.feedback ?? "");
  const [busy, setBusy] = useState<"REVIEWED" | "RETURNED" | null>(null);
  const st = sub.status ? SUB_STATUS[sub.status] : null;

  async function review(status: "REVIEWED" | "RETURNED") {
    if (!sub.id) return;
    if (status === "RETURNED" && !feedback.trim()) {
      toast.error("Опишите в комментарии, что нужно доработать");
      return;
    }
    setBusy(status);
    try {
      const res = await api.post<any>(`/api/submissions/${sub.id}/review`, {
        status,
        score: status === "REVIEWED" ? Number(score) : null,
        feedback: feedback.trim() || null,
      });
      toast.success(
        status === "REVIEWED"
          ? `Задание зачтено${res.xpAwarded ? `, начислено +${res.xpAwarded} XP` : ""}. Ученик и родители уведомлены.`
          : `Задание возвращено на доработку${res.xpRevoked ? " (ранее начисленные XP отменены компенсирующей записью)" : ""}.`,
      );
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  const hasWork = Boolean(sub.content || sub.link_url);

  return (
    <div className="rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={sub.student_name} color={sub.avatar_color} size={38} />
          <div className="min-w-0">
            <p className="truncate font-medium">{sub.student_name}</p>
            <p className="text-xs text-muted">
              {sub.submitted_at ? `Сдано ${fmtDateTime(sub.submitted_at)} · ${fmtRelative(sub.submitted_at)}` : "Работа ещё не сдана"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sub.score !== null && sub.score !== undefined && sub.status === "REVIEWED" && <Badge tone="success">{sub.score}/100</Badge>}
          {st ? <Badge tone={st.tone}>{st.label}</Badge> : <Badge tone="muted">Не сдано</Badge>}
        </div>
      </div>

      {hasWork && (
        <div className="mt-3 space-y-2 rounded-xl border border-line/10 bg-[rgb(var(--c-bg))]/50 p-3.5">
          {sub.content && <p className="whitespace-pre-line text-sm leading-relaxed">{sub.content}</p>}
          {sub.link_url && (
            <a href={sub.link_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 break-all text-sm">
              <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {sub.link_url}
            </a>
          )}
        </div>
      )}

      {sub.reviewed_at && sub.status !== "SUBMITTED" && sub.feedback && (
        <p className="mt-3 rounded-xl bg-ink/[0.04] px-3.5 py-2.5 text-sm text-muted">
          <span className="font-medium text-ink">Комментарий преподавателя:</span> {sub.feedback}
        </p>
      )}

      {canReview && sub.id && (
        <div className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-3.5">
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <Field label="Оценка (0–100)">
              <input className="input" type="number" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} />
            </Field>
            <Field label={sub.status === "REVIEWED" ? "Комментарий к проверке" : "Комментарий ученику"}>
              <input className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={sub.status === "REVIEWED" ? "Что получилось хорошо, что улучшить" : "Что нужно доработать (обязательно для возврата)"} maxLength={3000} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => void review("REVIEWED")} loading={busy === "REVIEWED"} disabled={busy !== null || sub.status === "REVIEWED"}>
              {sub.status === "REVIEWED" ? "Уже зачтено" : `Зачесть и начислить +${assignment.xp_reward} XP`}
            </Button>
            <Button size="sm" variant="secondary" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => void review("RETURNED")} loading={busy === "RETURNED"} disabled={busy !== null || sub.status === "RETURNED"}>
              Вернуть на доработку
            </Button>
            <span className="text-[11px] text-muted">При повторной проверке XP не начисляются дважды; возврат отменяет начисление компенсирующей записью.</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Student / parent
// ─────────────────────────────────────────────────────────────────────────────

function StudentAssignments({ isStudent }: { isStudent: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<{ items: any[] }>("/api/assignments");
  const [openId, setOpenId] = useState<number | null>(Number(params.get("assignment") || params.get("open")) || null);
  const [filter, setFilter] = useState<"all" | "todo" | "review" | "done">("all");
  const [child, setChild] = useState("");

  useEffect(() => {
    const q = Number(params.get("assignment") || params.get("open")) || null;
    setOpenId(q);
  }, [params]);

  const items = useMemo(() => {
    const all = data?.items ?? [];
    return child ? all.filter((i) => String(i.student_id) === child) : all;
  }, [data, child]);

  const studentIds = useMemo(() => {
    const map = new Map<number, string>();
    for (const i of data?.items ?? []) map.set(i.student_id, i.student_name);
    return [...map.entries()];
  }, [data]);

  const shown = items.filter((i) => {
    if (filter === "todo") return !i.submission_status || i.submission_status === "RETURNED";
    if (filter === "review") return i.submission_status === "SUBMITTED";
    if (filter === "done") return i.submission_status === "REVIEWED";
    return true;
  });

  function open(id: number | null) {
    setOpenId(id);
    router.replace(id ? `/assignments?assignment=${id}` : "/assignments");
  }

  const detail = useApi<any>(openId ? `/api/assignments/${openId}` : null);

  const { locale } = useI18n();
  const counts = {
    all: items.length,
    todo: items.filter((i) => !i.submission_status || i.submission_status === "RETURNED").length,
    review: items.filter((i) => i.submission_status === "SUBMITTED").length,
    done: items.filter((i) => i.submission_status === "REVIEWED").length,
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Оқыту" : locale === "en" ? "Learning" : "Обучение"}
        title={locale === "kz" ? "Тапсырмалар" : locale === "en" ? "Assignments" : "Задания"}
        sub={isStudent ? "Задания ваших групп: сдавайте решения, следите за проверкой и получайте XP за зачтённые работы." : "Задания групп ваших детей: что сдано, что проверено и какие оценки получены."}
      />

      {studentIds.length > 1 && (
        <Card className="mb-5" padded={false}>
          <div className="p-4">
            <Select value={child} onChange={(e) => setChild(e.target.value)} aria-label="Выбрать ребёнка" className="sm:w-72">
              <option value="">Все дети</option>
              {studentIds.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </Select>
          </div>
        </Card>
      )}

      {loading && !data ? (
        <Card><TableSkeleton rows={5} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="Заданий пока нет" text="Когда преподаватель создаст задание для вашей группы, оно появится здесь, а вы получите уведомление." />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-1.5">
            {([
              ["all", `Все (${counts.all})`],
              ["todo", `К сдаче (${counts.todo})`],
              ["review", `На проверке (${counts.review})`],
              ["done", `Проверено (${counts.done})`],
            ] as const).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={cn("rounded-xl border px-3 py-1.5 text-xs font-medium transition-all", filter === k ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
                {label}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <Card><EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="Здесь пусто" text="В этой категории заданий нет." /></Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {shown.map((a) => {
                const st = a.submission_status ? SUB_STATUS[a.submission_status] : null;
                const overdue = a.due_at && new Date(a.due_at).getTime() < Date.now() && a.submission_status !== "REVIEWED";
                return (
                  <button key={`${a.id}-${a.student_id}`} type="button" onClick={() => open(a.id)} className="card card-hover card-pad text-left">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink/[0.05] px-2 py-0.5 text-[11px] text-muted">
                            <span className="h-2 w-2 rounded-full" style={{ background: a.course_color || "#7867FF" }} />
                            {a.group_name}
                          </span>
                          {studentIds.length > 1 && <Badge tone="secondary">{a.student_name}</Badge>}
                        </div>
                        <h2 className="mt-2.5 font-display text-lg font-semibold leading-snug">{a.title}</h2>
                        {a.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{a.description}</p>}
                      </div>
                      <Badge tone="primary">+{a.xp_reward} XP</Badge>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={cn("inline-flex items-center gap-1.5", overdue ? "text-danger" : "text-muted")}>
                        <CalendarClock className="h-3.5 w-3.5" />
                        {a.due_at ? `До ${fmtDateTime(a.due_at)}` : "Без дедлайна"}
                        {overdue ? " · срок истёк" : ""}
                      </span>
                      <span className="flex items-center gap-2">
                        {a.submission_status === "REVIEWED" && a.score !== null && <span className="font-semibold text-success">{a.score}/100</span>}
                        {st ? <Badge tone={st.tone}>{st.label}</Badge> : <Badge tone="muted">Не сдано</Badge>}
                      </span>
                    </div>
                    {a.feedback && a.submission_status !== "SUBMITTED" && (
                      <p className="mt-3 line-clamp-2 rounded-xl bg-ink/[0.035] px-3 py-2 text-xs text-muted">
                        <span className="font-medium text-ink">Отзыв:</span> {a.feedback}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={openId !== null}
        onClose={() => { setOpenId(null); router.replace("/assignments"); }}
        title={detail.data?.assignment?.title ?? "Задание"}
        subtitle={detail.data?.assignment ? `${detail.data.assignment.group_name}${detail.data.assignment.due_at ? ` · до ${fmtDateTime(detail.data.assignment.due_at)}` : " · без дедлайна"} · +${detail.data.assignment.xp_reward} XP` : undefined}
        size="lg"
        footer={<Button variant="ghost" onClick={() => { setOpenId(null); router.replace("/assignments"); }}>Закрыть</Button>}
      >
        {detail.loading && !detail.data ? (
          <PageLoader />
        ) : detail.error && !detail.data ? (
          <ErrorState message={detail.error} onRetry={detail.reload} />
        ) : detail.data ? (
          <StudentDetail key={detail.data.assignment.id} detail={detail.data} isStudent={isStudent} onChanged={() => { detail.reload(); reload(); }} />
        ) : null}
      </Modal>
    </div>
  );
}

function StudentDetail({ detail, isStudent, onChanged }: { detail: any; isStudent: boolean; onChanged: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const a = detail.assignment;
  const subs: any[] = detail.submissions ?? [];
  const [content, setContent] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-5">
      {a.description && (
        <div className="rounded-2xl border border-line/10 bg-ink/[0.025] p-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"><FileText className="h-3.5 w-3.5" /> Описание задания</p>
          <p className="whitespace-pre-line text-sm leading-relaxed">{a.description}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Badge tone="primary"><Award className="mr-1 h-3 w-3" /> +{a.xp_reward} XP за зачёт</Badge>
        <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> {a.due_at ? `Дедлайн: ${fmtDateTime(a.due_at)}` : "Без дедлайна"}</span>
        {!a.is_published && <Badge tone="muted">Черновик</Badge>}
      </div>

      {subs.length === 0 && <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="Задание не относится к вашим группам" />}

      {subs.map((sub) => {
        const st = sub.status ? SUB_STATUS[sub.status] : null;
        const canSubmit = isStudent && sub.status !== "REVIEWED";
        const showForm = canSubmit && (editing || !sub.status || sub.status === "RETURNED");
        return (
          <div key={sub.student_id} className="rounded-2xl border border-line/12 p-4">
            {subs.length > 1 && <p className="mb-3 font-medium">{sub.student_name}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {st ? <Badge tone={st.tone}>{st.label}</Badge> : <Badge tone="muted">Не сдано</Badge>}
                {sub.status === "REVIEWED" && sub.score !== null && <Badge tone="success">{sub.score}/100</Badge>}
              </div>
              {sub.submitted_at && <span className="text-xs text-muted">Сдано {fmtDateTime(sub.submitted_at)}</span>}
            </div>

            {sub.status && !showForm && (
              <div className="mt-3 space-y-2 rounded-xl border border-line/10 bg-ink/[0.025] p-3.5">
                {sub.content && <p className="whitespace-pre-line text-sm leading-relaxed">{sub.content}</p>}
                {sub.link_url && (
                  <a href={sub.link_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 break-all text-sm">
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {sub.link_url}
                  </a>
                )}
              </div>
            )}

            {sub.status === "REVIEWED" && sub.feedback && (
              <p className="mt-3 rounded-xl bg-success/[0.07] px-3.5 py-2.5 text-sm text-muted">
                <span className="font-medium text-ink">Отзыв преподавателя:</span> {sub.feedback}
              </p>
            )}
            {sub.status === "RETURNED" && sub.feedback && (
              <p className="mt-3 rounded-xl bg-danger/[0.07] px-3.5 py-2.5 text-sm text-muted">
                <span className="font-medium text-danger">Нужно доработать:</span> {sub.feedback}
              </p>
            )}

            {showForm ? (
              <div className="mt-4 space-y-3">
                <Field label="Решение (текст, пояснение)" hint="Опишите, что сделано, какие технологии использованы">
                  <textarea className="input min-h-[110px]" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Текст решения…" maxLength={5000} />
                </Field>
                <Field label="Ссылка на работу" hint="GitHub, деплой, демо, документ — http:// или https://">
                  <input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://github.com/username/project" maxLength={500} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button
                    icon={<Send className="h-4 w-4" />}
                    loading={busy}
                    onClick={async () => {
                      if (!content.trim() && !link.trim()) {
                        toast.error("Добавьте текст решения или ссылку");
                        return;
                      }
                      if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())) {
                        toast.error("Ссылка должна начинаться с http:// или https://");
                        return;
                      }
                      setBusy(true);
                      try {
                        await api.post(`/api/assignments/${a.id}/submit`, { content: content.trim() || null, linkUrl: link.trim() || null });
                        toast.success("Решение отправлено преподавателю на проверку");
                        setEditing(false);
                        onChanged();
                      } catch (e) {
                        toast.error(errMsg(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {sub.status === "RETURNED" ? "Отправить доработанное решение" : sub.status === "SUBMITTED" ? "Обновить решение" : "Сдать задание"}
                  </Button>
                  {sub.status && editing && (
                    <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Отмена</Button>
                  )}
                </div>
              </div>
            ) : canSubmit && sub.status === "SUBMITTED" ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button variant="secondary" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => { setContent(sub.content ?? ""); setLink(sub.link_url ?? ""); setEditing(true); }}>
                  Изменить решение
                </Button>
                <span className="text-xs text-muted">Преподаватель ещё не проверил работу — можно обновить до проверки.</span>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
