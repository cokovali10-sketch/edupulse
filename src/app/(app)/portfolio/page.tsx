"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  Lock,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtRelative } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { resolveProjectCover } from "@/lib/media";
import { useToast } from "@/components/providers";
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
  RarityBadge,
  SafeImage,
  SectionTitle,
  Select,
  StatCard,
  Switch,
  Tabs,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const EMPTY_PROJECT = {
  id: 0,
  title: "",
  description: "",
  category: "",
  githubUrl: "",
  demoUrl: "",
  imageUrl: "",
  technologies: "",
  courseId: "",
  status: "PUBLISHED",
  isVisible: true,
};

export default function PortfolioPage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем портфолио…" />}>
      <PortfolioInner />
    </Suspense>
  );
}

function PortfolioInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { me, role, can, loading: meLoading } = useMe();
  const isStudent = role === "STUDENT";
  const canModerate = can("portfolio.moderate");
  const canViewAny = can("portfolio.viewAny") || role === "ADMIN" || role === "SUPER_ADMIN";

  const [studentId, setStudentId] = useState(params.get("studentId") ?? "");
  const [tab, setTab] = useState<"moderation" | "viewer">(params.get("studentId") ? "viewer" : canModerate ? "moderation" : "viewer");

  useEffect(() => {
    const sid = params.get("studentId") ?? "";
    const t = params.get("tab");
    if (sid) {
      setStudentId(sid);
      setTab("viewer");
    } else if (t === "moderation" && canModerate) {
      setTab("moderation");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const students = useApi<{ items: any[] }>(!isStudent && canViewAny ? "/api/students?page=1&size=100" : null);
  const moderation = useApi<any>(!isStudent && canModerate ? "/api/portfolio/moderation" : null);

  function goViewer(id: string) {
    setStudentId(id);
    setTab("viewer");
    router.replace(`/portfolio${id ? `?studentId=${id}` : ""}`);
  }

  if (meLoading) return <PageLoader label="Загружаем портфолио…" />;

  if (isStudent) {
    return (
      <div className="animate-fade-up">
        <PageHeader eyebrow="Развитие" title="Моё портфолио" sub="Личная витрина проектов. По умолчанию портфолио приватное: публичная страница создаётся только после запроса и модерации, а персональные данные на ней скрыты." />
        <PortfolioEditor studentId="" slugPreview={me?.portfolioSlug ?? null} />
      </div>
    );
  }

  const tabs: { value: "moderation" | "viewer"; label: string; count?: number }[] = [];
  if (canModerate) tabs.push({ value: "moderation", label: "Модерация публикаций", count: moderation.data?.items?.length });
  if (canViewAny || canModerate) tabs.push({ value: "viewer", label: "Портфолио ученика" });
  else tabs.push({ value: "viewer", label: "Портфолио" });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Развитие"
        title="Портфолио учеников"
        sub={
          canModerate
            ? "Публикация портфолио возможна только после модерации. На публичной странице отображаются имя и первая буква фамилии, без контактов и личных данных несовершеннолетних."
            : "Просмотр портфолио привязанных учеников: проекты, достижения и статус публикации."
        }
      />

      <Tabs className="mb-5" value={tab} onChange={(t) => setTab(t)} tabs={tabs} />

      {tab === "moderation" && canModerate && (
        <ModerationTab
          mod={moderation}
          onOpen={(id) => goViewer(String(id))}
          onChanged={() => {
            moderation.reload();
          }}
        />
      )}

      {tab === "viewer" && (
        <>
          {(canViewAny || canModerate) && !studentId && (
            <Card className="mb-5" padded={false}>
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Выберите ученика</p>
                  <p className="text-xs text-muted">Портфолио приватных учеников доступно только сотрудникам центра и привязанным родителям.</p>
                </div>
                <Select className="sm:w-80" value={studentId} onChange={(e) => goViewer(e.target.value)} aria-label="Выбрать ученика">
                  <option value="">Выберите ученика…</option>
                  {(students.data?.items ?? []).map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}{s.grade ? ` · ${s.grade}` : ""}{s.is_active ? "" : " (архив)"}
                    </option>
                  ))}
                </Select>
              </div>
            </Card>
          )}

          {canModerate && !studentId && moderation.data?.items?.some((i: any) => i.is_public === 2) && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-sm text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              Есть портфолио, ожидающие модерации. Откройте вкладку «Модерация публикаций», чтобы проверить содержание и принять решение.
            </div>
          )}

          {studentId ? (
            <PortfolioEditor key={studentId} studentId={studentId} slugPreview={null} />
          ) : (
            <Card>
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" />}
                title="Портфолио не выбрано"
                text={canModerate ? "Выберите ученика в списке выше или откройте портфолио из вкладки модерации." : "Выберите ученика, чтобы посмотреть его портфолио."}
              />
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Moderation
// ─────────────────────────────────────────────────────────────────────────────

function ModerationTab({ mod, onOpen, onChanged }: { mod: any; onOpen: (studentId: number) => void; onChanged: () => void }) {
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmMod, setConfirmMod] = useState<{ studentId: number; action: "reject" | "unpublish" } | null>(null);

  async function moderate(studentId: number, action: "approve" | "reject" | "unpublish", confirmed = false) {
    if ((action === "reject" || action === "unpublish") && !confirmed) {
      setConfirmMod({ studentId, action });
      return;
    }
    setBusyId(studentId);
    try {
      await api.patch("/api/portfolio", action === "unpublish" ? { studentId, isPublic: false } : { studentId, moderation: action });
      toast.success(action === "approve" ? "Портфолио опубликовано" : action === "reject" ? "Публикация отклонена, ученик уведомлён" : "Портфолио снято с публикации");
      setConfirmMod(null);
      mod.reload();
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  if (mod.loading && !mod.data) return <PageLoader label="Загружаем очередь модерации…" />;
  if (mod.error && !mod.data) return <ErrorState message={mod.error} onRetry={mod.reload} />;
  const items: any[] = mod.data?.items ?? [];

  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="Очередь модерации пуста" text="Здесь появятся портфолио, для которых ученики запросили публикацию. Опубликованные портфолио также отображаются здесь — их можно снять с публикации." />
      </Card>
    );
  }

  const pending = items.filter((i) => i.is_public === 2);
  const published = items.filter((i) => i.is_public === 1);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Ожидают модерации" value={pending.length} icon={<ShieldCheck className="h-5 w-5" />} tone={pending.length ? "warning" : "success"} />
        <StatCard label="Опубликовано" value={published.length} icon={<Globe className="h-5 w-5" />} tone="success" />
        <StatCard label="Всего в очереди" value={items.length} icon={<FolderKanban className="h-5 w-5" />} tone="primary" />
      </div>

      <ModerationList title="Ожидают решения" sub="Проверьте описание и проекты перед публикацией. На публичной странице не показываются фамилия целиком, email, телефон и оценки." items={pending} busyId={busyId} onOpen={onOpen} onModerate={moderate} />
      <ModerationList title="Опубликованные портфолио" sub="Доступны по публичной ссылке /p/<slug>. Публикацию можно отозвать в любой момент." items={published} busyId={busyId} onOpen={onOpen} onModerate={moderate} />

      <ConfirmDialog
        open={Boolean(confirmMod)}
        onClose={() => busyId === null && setConfirmMod(null)}
        onConfirm={() => { if (confirmMod) void moderate(confirmMod.studentId, confirmMod.action, true); }}
        loading={busyId !== null}
        title={confirmMod?.action === "reject" ? "Отклонить публикацию?" : "Снять портфолио с публикации?"}
        confirmLabel={confirmMod?.action === "reject" ? "Отклонить" : "Снять"}
        message={
          confirmMod?.action === "reject"
            ? "Портфолио вернётся в приватный режим, а ученик получит уведомление."
            : "Публичная ссылка перестанет открываться до повторной публикации."
        }
      />
    </div>
  );
}

function ModerationList({
  title,
  sub,
  items,
  busyId,
  onOpen,
  onModerate,
}: {
  title: string;
  sub: string;
  items: any[];
  busyId: number | null;
  onOpen: (studentId: number) => void;
  onModerate: (studentId: number, action: "approve" | "reject" | "unpublish") => void;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <SectionTitle title={title} sub={sub} />
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((p) => {
          const isPending = p.is_public === 2;
          return (
            <Card key={p.id} className={cn(isPending && "border-warning/30")}>
              <div className="flex items-start gap-3">
                <Avatar name={p.student_name} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{p.student_name}</p>
                    {isPending ? <Badge tone="warning">На модерации</Badge> : <Badge tone="success">Опубликовано</Badge>}
                  </div>
                  <p className="text-xs text-muted">{p.grade || "—"}{p.groups ? ` · ${p.groups}` : ""}</p>
                  <p className="mt-2 text-sm font-medium">{p.headline || "Заголовок не указан"}</p>
                  {p.bio && <p className="mt-1 line-clamp-3 text-sm text-muted">{p.bio}</p>}
                  <p className="mt-2 text-[11px] text-muted">
                    Проектов: {p.projects} · опубликованных и видимых: {p.published_projects} · обновлено {fmtRelative(p.updated_at)}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {isPending ? (
                  <>
                    <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} loading={busyId === p.student_id} onClick={() => onModerate(p.student_id, "approve")}>
                      Опубликовать
                    </Button>
                    <Button size="sm" variant="secondary" icon={<XCircle className="h-3.5 w-3.5" />} disabled={busyId === p.student_id} onClick={() => onModerate(p.student_id, "reject")}>
                      Отклонить
                    </Button>
                  </>
                ) : (
                  <>
                    <a href={`/p/${p.slug}`} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                      <ExternalLink className="h-3.5 w-3.5" /> Публичная страница
                    </a>
                    <Button size="sm" variant="secondary" icon={<Undo2 className="h-3.5 w-3.5" />} disabled={busyId === p.student_id} onClick={() => onModerate(p.student_id, "unpublish")}>
                      Снять с публикации
                    </Button>
                  </>
                )}
                <Button size="sm" variant="ghost" icon={<Eye className="h-3.5 w-3.5" />} onClick={() => onOpen(p.student_id)}>
                  Открыть портфолио
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Viewer / editor
// ─────────────────────────────────────────────────────────────────────────────

function PortfolioEditor({ studentId, slugPreview }: { studentId: string; slugPreview: string | null }) {
  const toast = useToast();
  const url = `/api/portfolio${studentId ? `?studentId=${studentId}` : ""}`;
  const { data, error, loading, reload } = useApi<any>(url);
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"none" | "create" | "edit" | "moderateReject">("none");
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [formError, setFormError] = useState<string | null>(null);

  const applyPortfolio = useCallback((p: any) => {
    setHeadline(p?.headline ?? "");
    setBio(p?.bio ?? "");
    setDirty(false);
  }, []);

  useEffect(() => {
    if (data?.portfolio) applyPortfolio(data.portfolio);
  }, [data?.portfolio?.id, data?.portfolio?.updated_at, applyPortfolio, data]);

  if (loading && !data) return <PageLoader label="Загружаем портфолио…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const p = data.portfolio;
  const projects: any[] = data.projects ?? [];
  const courses: any[] = data.courses ?? [];
  const canEdit: boolean = data.canEdit;
  const isModerator: boolean = data.isModerator;
  const state: number = p.is_public;
  const slug: string | null = p.slug ?? slugPreview;
  const published = projects.filter((x) => x.status === "PUBLISHED" && x.is_visible);

  async function saveBasics() {
    setBusy(true);
    try {
      await api.patch("/api/portfolio", studentId ? { studentId: Number(studentId), headline: headline.trim() || null, bio: bio.trim() || null } : { headline: headline.trim() || null, bio: bio.trim() || null });
      toast.success("Описание портфолио сохранено");
      setDirty(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function changePublish(next: boolean) {
    if (!canEdit) return;
    setBusy(true);
    try {
      const body = studentId ? { studentId: Number(studentId), isPublic: next } : { isPublic: next };
      await api.patch("/api/portfolio", body);
      if (next) toast.success("Запрос на публикацию отправлен. Администратор проверит портфолио и опубликует его.");
      else toast.success(state === 2 ? "Запрос на публикацию отозван" : "Портфолио снято с публикации и снова приватное");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function moderate(action: "approve" | "reject" | "unpublish") {
    setBusy(true);
    try {
      await api.patch("/api/portfolio", action === "unpublish" ? { studentId: Number(p.student_id), isPublic: false } : { studentId: Number(p.student_id), moderation: action });
      toast.success(action === "approve" ? "Портфолио опубликовано" : action === "reject" ? "Публикация отклонена, ученик уведомлён" : "Портфолио снято с публикации");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function openCreate() {
    setForm(EMPTY_PROJECT);
    setFormError(null);
    setModal("create");
  }

  function openEdit(pr: any) {
    setForm({
      id: pr.id,
      title: pr.title,
      description: pr.description ?? "",
      category: pr.category ?? "",
      githubUrl: pr.github_url ?? "",
      demoUrl: pr.demo_url ?? "",
      imageUrl: pr.image_url ?? "",
      technologies: pr.technologies ?? "",
      courseId: pr.course_id ? String(pr.course_id) : "",
      status: pr.status,
      isVisible: Boolean(pr.is_visible),
    });
    setFormError(null);
    setModal("edit");
  }

  async function saveProject() {
    setFormError(null);
    if (form.title.trim().length < 2) {
      setFormError("Укажите название проекта (минимум 2 символа)");
      return;
    }
    for (const [label, v] of [["GitHub", form.githubUrl], ["Демо", form.demoUrl], ["Изображение", form.imageUrl]] as const) {
      if (v.trim() && !/^https?:\/\/\S+$/i.test(v.trim())) {
        setFormError(`${label}: ссылка должна начинаться с http:// или https://`);
        return;
      }
    }
    setBusy(true);
    try {
      const body = {
        title: form.title,
        description: form.description || null,
        category: form.category || null,
        githubUrl: form.githubUrl || null,
        demoUrl: form.demoUrl || null,
        imageUrl: form.imageUrl || null,
        technologies: form.technologies || null,
        courseId: form.courseId ? Number(form.courseId) : null,
        status: form.status,
        isVisible: form.isVisible,
      };
      if (form.id) {
        await api.patch(`/api/portfolio/projects/${form.id}`, body);
        toast.success("Проект обновлён");
      } else {
        const res = await api.post<any>("/api/portfolio/projects", body);
        toast.success(res.xpAwarded ? `Проект добавлен в портфолио! Начислено +${res.xpAwarded} XP` : "Проект добавлен в портфолио");
        if (res.newAchievements?.length) toast.toast(`Открыты достижения: ${res.newAchievements.map((a: any) => a.name).join(", ")}`, "info");
      }
      setModal("none");
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(pr: any) {
    if (!confirm(`Удалить проект «${pr.title}» из портфолио?`)) return;
    try {
      await api.del(`/api/portfolio/projects/${pr.id}`);
      toast.success("Проект удалён");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <div className="space-y-5">
      {/* Header card */}
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            {state === 1 ? (
              <Badge tone="success"><Globe className="mr-1 h-3 w-3" /> Опубликовано</Badge>
            ) : state === 2 ? (
              <Badge tone="warning"><ShieldCheck className="mr-1 h-3 w-3" /> На модерации</Badge>
            ) : (
              <Badge tone="muted"><Lock className="mr-1 h-3 w-3" /> Приватное портфолио</Badge>
            )}
            {state === 1 && slug && (
              <a href={`/p/${slug}`} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 text-xs">
                <ExternalLink className="h-3.5 w-3.5" /> /p/{slug}
              </a>
            )}
            {!canEdit && <span className="text-xs text-muted">Режим просмотра · обновлено {fmtDateTime(p.updated_at)}</span>}
          </div>

          {canEdit ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="space-y-3">
                <Field label="Заголовок портфолио" hint="Коротко о себе: направление, цель, ключевые интересы">
                  <input className="input" value={headline} maxLength={160} onChange={(e) => { setHeadline(e.target.value); setDirty(true); }} placeholder="Например: Python-разработчик · создаю телеграм-ботов" />
                </Field>
                <Field label="О себе" hint="Расскажите о себе, чему учитесь и какие задачи вам интересны. Не указывайте телефон, адрес и другую личную информацию.">
                  <textarea className="input min-h-[110px]" value={bio} maxLength={2000} onChange={(e) => { setBio(e.target.value); setDirty(true); }} placeholder="Ваша история, цели в обучении, любимые технологии…" />
                </Field>
                <Button onClick={() => void saveBasics()} loading={busy} disabled={!dirty}>
                  Сохранить описание
                </Button>
              </div>
              <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-accent" /> Публикация</p>
                {state === 0 && (
                  <>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">Портфолио видно только вам и сотрудникам центра. Чтобы получить публичную ссылку, отправьте его на модерацию.</p>
                    <Button className="mt-3 w-full justify-center" size="sm" icon={<Send className="h-3.5 w-3.5" />} onClick={() => void changePublish(true)} loading={busy}>
                      Запросить публикацию
                    </Button>
                  </>
                )}
                {state === 2 && (
                  <>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">Запрос отправлен администратору. После одобрения портфолио появится по публичной ссылке. До решения оно остаётся приватным.</p>
                    <Button className="mt-3 w-full justify-center" size="sm" variant="secondary" icon={<Undo2 className="h-3.5 w-3.5" />} onClick={() => void changePublish(false)} loading={busy}>
                      Отозвать запрос
                    </Button>
                  </>
                )}
                {state === 1 && (
                  <>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">Портфолио опубликовано. На публичной странице видны только имя и первая буква фамилии, заголовок, описание, уровень, опубликованные видимые проекты и достижения.</p>
                    <Button className="mt-3 w-full justify-center" size="sm" variant="secondary" icon={<Lock className="h-3.5 w-3.5" />} onClick={() => void changePublish(false)} loading={busy}>
                      Снять с публикации
                    </Button>
                  </>
                )}
                <ul className="mt-4 space-y-1.5 text-[11px] leading-relaxed text-muted">
                  <li>• На публичной странице нет фамилии целиком, email, телефона и оценок.</li>
                  <li>• Скрытые и черновые проекты не попадают на публичную страницу.</li>
                  <li>• Публикацию можно отозвать в любой момент.</li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <h1 className="font-display text-2xl font-bold tracking-tight">{p.headline || "Заголовок не указан"}</h1>
              {p.bio ? <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-muted">{p.bio}</p> : <p className="mt-2 text-sm text-muted">Описание пока не заполнено.</p>}
            </div>
          )}

          {isModerator && !canEdit && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line/10 pt-4">
              {state === 2 && (
                <>
                  <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} loading={busy} onClick={() => void moderate("approve")}>Опубликовать</Button>
                  <Button size="sm" variant="secondary" icon={<XCircle className="h-3.5 w-3.5" />} disabled={busy} onClick={() => void moderate("reject")}>Отклонить</Button>
                </>
              )}
              {state === 1 && (
                <Button size="sm" variant="secondary" icon={<Undo2 className="h-3.5 w-3.5" />} loading={busy} onClick={() => void moderate("unpublish")}>Снять с публикации</Button>
              )}
              {state === 0 && <p className="text-xs text-muted">Портфолио приватное — ученик ещё не запрашивал публикацию.</p>}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Проектов всего" value={projects.length} hint={`опубликовано и видимо: ${published.length}`} icon={<FolderKanban className="h-5 w-5" />} tone="primary" />
        <StatCard label="На публичной странице" value={state === 1 ? published.length : 0} hint={state === 1 ? "проектов видно гостям" : "появится после публикации"} icon={<Globe className="h-5 w-5" />} tone={state === 1 ? "success" : "secondary"} />
        <StatCard label="Видимость" value={state === 1 ? "Публичное" : state === 2 ? "На модерации" : "Приватное"} hint={canEdit ? "изменить можно в блоке «Публикация»" : undefined} icon={state === 1 ? <Eye className="h-5 w-5" /> : <Lock className="h-5 w-5" />} tone={state === 1 ? "success" : state === 2 ? "warning" : "accent"} />
      </div>

      <div>
        <SectionTitle
          title="Проекты"
          sub={canEdit ? "Каждый новый проект приносит XP один раз. Решите, показывать ли проект на публичной странице." : "Проекты ученика в портфолио"}
          action={canEdit ? <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Добавить проект</Button> : undefined}
        />
        {projects.length === 0 ? (
          <Card>
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="Проектов пока нет"
              text={canEdit ? "Добавьте первый проект: сайт, бота, игру, исследование или дизайн-макет. За каждый проект начисляется XP." : "Ученик ещё не добавил проекты в портфолио."}
              action={canEdit ? <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Добавить проект</Button> : undefined}
            />
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {projects.map((pr, idx) => {
              const cover = resolveProjectCover(pr.category, pr.image_url, idx);
              return (
              <Card key={pr.id} padded={false} className="flex flex-col overflow-hidden">
                <div className="relative h-40 w-full overflow-hidden">
                  <SafeImage src={cover.url} alt={pr.title} fallbackColor={pr.course_color || "#8B5CF6"} className="h-full w-full" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pr.category && <Badge tone="accent">{pr.category}</Badge>}
                      {pr.course && <Badge tone="secondary">{pr.course}</Badge>}
                      {pr.status === "PUBLISHED" ? <Badge tone="success">Опубликован</Badge> : <Badge tone="muted">Черновик</Badge>}
                      {pr.is_visible ? <Badge tone="muted"><Eye className="mr-1 h-3 w-3" /> Видимый</Badge> : <Badge tone="warning"><EyeOff className="mr-1 h-3 w-3" /> Скрыт</Badge>}
                    </div>
                    <h3 className="mt-2.5 font-display text-lg font-semibold">{pr.title}</h3>
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0 gap-1">
                      <button className="btn-icon h-8 w-8" onClick={() => openEdit(pr)} aria-label={`Редактировать ${pr.title}`} title="Редактировать"><Pencil className="h-3.5 w-3.5" /></button>
                      <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => void deleteProject(pr)} aria-label={`Удалить ${pr.title}`} title="Удалить"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  )}
                </div>
                {pr.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{pr.description}</p>}
                {pr.technologies && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {String(pr.technologies).split(/[,;]/).map((t: string) => t.trim()).filter(Boolean).map((t: string, i: number) => (
                      <span key={i} className="rounded-md bg-ink/[0.05] px-2 py-0.5 font-mono text-[11px] text-muted">{t}</span>
                    ))}
                  </div>
                )}
                {(pr.github_url || pr.demo_url) && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {pr.github_url && <a href={pr.github_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 text-xs"><ExternalLink className="h-3.5 w-3.5" /> Код на GitHub</a>}
                    {pr.demo_url && <a href={pr.demo_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 text-xs"><ExternalLink className="h-3.5 w-3.5" /> Демо</a>}
                  </div>
                )}
                <p className="mt-3 text-[11px] text-muted">Добавлен {fmtDateTime(pr.created_at)}</p>
                </div>
              </Card>
            );
            })}
          </div>
        )}
      </div>

      {(Array.isArray(p.achievements) && p.achievements.length > 0) || (Array.isArray(p.completedCourses) && p.completedCourses.length > 0) ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionTitle title={<span className="inline-flex items-center gap-2"><Award className="h-4 w-4 text-warning" /> Достижения</span>} />
            {!p.achievements?.length ? (
              <p className="text-xs text-muted">Достижений пока нет.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {p.achievements.map((a: any) => (
                  <div key={a.id} className="inline-flex items-center gap-2 rounded-xl border border-border bg-elevated/45 px-3 py-1.5 text-xs">
                    <span className="font-medium text-ink">{a.name}</span>
                    <RarityBadge rarity={a.rarity} />
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <SectionTitle title={<span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-accent" /> Пройденные курсы</span>} />
            {!p.completedCourses?.length ? (
              <p className="text-xs text-muted">Курсов пока не завершено.</p>
            ) : (
              <div className="space-y-2">
                {p.completedCourses.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-border bg-elevated/45 px-3 py-2 text-xs">
                    <span className="font-medium text-ink">{c.title}</span>
                    <Badge tone="success">{c.completed_modules}/{c.total_modules} мод.</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* Project modal */}
      <Modal
        open={modal === "create" || modal === "edit"}
        onClose={() => !busy && setModal("none")}
        title={modal === "edit" ? "Редактировать проект" : "Новый проект"}
        subtitle={modal === "create" ? "Проект сразу принесёт XP и будет учтён в достижениях" : undefined}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal("none")} disabled={busy}>Отмена</Button>
            <Button onClick={() => void saveProject()} loading={busy}>{modal === "edit" ? "Сохранить" : "Добавить проект"}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название проекта" required className="sm:col-span-2">
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Например, Telegram-бот для расписания" maxLength={160} />
          </Field>
          <Field label="Описание" className="sm:col-span-2" hint="Что делает проект, какую задачу решает, чему вы научились">
            <textarea className="input min-h-[100px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={3000} />
          </Field>
          <Field label="Категория">
            <input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Веб, бот, игра, дизайн…" maxLength={60} />
          </Field>
          <Field label="Курс">
            <select className="input" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              <option value="">Не привязан к курсу</option>
              {courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
          <Field label="Технологии" hint="Через запятую: Python, aiogram, SQLite">
            <input className="input" value={form.technologies} onChange={(e) => setForm({ ...form, technologies: e.target.value })} maxLength={300} />
          </Field>
          <Field label="Ссылка на код (GitHub)">
            <input className="input" value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} placeholder="https://github.com/…" maxLength={500} />
          </Field>
          <Field label="Ссылка на демо">
            <input className="input" value={form.demoUrl} onChange={(e) => setForm({ ...form, demoUrl: e.target.value })} placeholder="https://…" maxLength={500} />
          </Field>
          <Field label="Ссылка на изображение">
            <input className="input" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://… (необязательно)" maxLength={500} />
          </Field>
          <Field label="Статус">
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="PUBLISHED">Опубликован (готов к показу)</option>
              <option value="DRAFT">Черновик (работа ещё идёт)</option>
            </select>
          </Field>
          <div className="flex items-end pb-2">
            <Switch checked={form.isVisible} onChange={(v) => setForm({ ...form, isVisible: v })} label="Показывать на публичной странице" />
          </div>
          <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
            На публичной странице портфолио видны только проекты со статусом «Опубликован» и включённым показом. Черновики и скрытые проекты остаются доступны только вам и сотрудникам центра.
          </p>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
        </div>
      </Modal>
    </div>
  );
}
