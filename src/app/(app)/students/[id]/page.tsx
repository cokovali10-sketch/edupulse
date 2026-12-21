"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Award,
  BookOpen,
  ClipboardCheck,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtNum, fmtRelative, SOURCE_RU as SRC, ROLE_RU } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useToast } from "@/components/providers";
import {
  AttendanceBadge,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  LevelPill,
  Modal,
  PageHeader,
  PageLoader,
  ProgressBar,
  RarityBadge,
  SectionTitle,
  StatCard,
  Tabs,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { can, role } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>(`/api/students/${id}`);
  const groupsApi = useApi<{ items: any[] }>("/api/groups");
  const assignmentsApi = useApi<{ items: any[] }>(`/api/assignments?studentId=${id}`);
  const [tab, setTab] = useState<"overview" | "attendance" | "assignments" | "xp" | "achievements" | "portfolio" | "parents">("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [xpOpen, setXpOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [parentOpen, setParentOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{ kind: "group" | "parent" | "archive"; id: number; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [edit, setEdit] = useState({ fullName: "", email: "", grade: "", birthDate: "", phone: "", notes: "" });
  const [xpForm, setXpForm] = useState({ amount: 20, reason: "" });
  const [groupSel, setGroupSel] = useState("");
  const [parentForm, setParentForm] = useState({ mode: "new" as "new" | "existing", parentId: "", fullName: "", email: "", password: "", relation: "parent" });

  const canManage = can("students.manage");
  const canAward = can("xp.award") && (role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER");

  if (loading && !data) return <PageLoader label="Загружаем профиль ученика…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const lvl = data.level;
  const s = data.stats;

  function openEdit() {
    setEdit({
      fullName: data.fullName ?? "",
      email: data.email ?? "",
      grade: data.grade ?? "",
      birthDate: data.birthDate ?? "",
      phone: data.phone ?? "",
      notes: data.notes ?? "",
    });
    setEditOpen(true);
  }

  async function saveEdit() {
    setBusy(true);
    try {
      await api.patch(`/api/students/${id}`, {
        fullName: edit.fullName,
        email: edit.email,
        grade: edit.grade || null,
        birthDate: edit.birthDate || null,
        phone: edit.phone || null,
        notes: edit.notes || null,
      });
      toast.success("Профиль ученика обновлён");
      setEditOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function awardXp() {
    setBusy(true);
    try {
      const res = await api.post<any>("/api/xp/award", { studentId: id, amount: Number(xpForm.amount), reason: xpForm.reason });
      toast.success(`Начислено ${xpForm.amount} XP. Баланс: ${res.balance ?? ""}`);
      if (res.newAchievements?.length) toast.toast(`Открыто достижений: ${res.newAchievements.length}`, "info");
      setXpOpen(false);
      setXpForm({ amount: 20, reason: "" });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function addGroup() {
    if (!groupSel) return;
    setBusy(true);
    try {
      await api.post(`/api/students/${id}/groups`, { groupId: Number(groupSel) });
      toast.success("Ученик добавлен в группу");
      setGroupOpen(false);
      setGroupSel("");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function runConfirmedAction() {
    if (!confirmState) return;
    setBusy(true);
    try {
      if (confirmState.kind === "group") {
        await api.del(`/api/students/${id}/groups?groupId=${confirmState.id}`);
        toast.success("Ученик исключён из группы");
      } else if (confirmState.kind === "parent") {
        await api.del(`/api/students/${id}/parents?relationId=${confirmState.id}`);
        toast.success("Связь удалена");
      } else if (confirmState.kind === "archive") {
        if (data.isActive) {
          await api.del(`/api/students/${id}`);
          toast.success("Ученик архивирован");
        } else {
          await api.patch(`/api/students/${id}`, { isActive: true });
          toast.success("Ученик восстановлен");
        }
      }
      setConfirmState(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function linkParent() {
    setBusy(true);
    try {
      if (parentForm.mode === "existing") {
        if (!parentForm.parentId) throw new Error("Выберите родителя");
        await api.post(`/api/students/${id}/parents`, { parentId: Number(parentForm.parentId), relation: parentForm.relation });
      } else {
        await api.post(`/api/students/${id}/parents`, {
          fullName: parentForm.fullName,
          email: parentForm.email,
          password: parentForm.password,
          relation: parentForm.relation,
        });
      }
      toast.success("Родитель привязан к ученику");
      setParentOpen(false);
      setParentForm({ mode: "new", parentId: "", fullName: "", email: "", password: "", relation: "parent" });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function unlinkParent(relationId: number) {
    setConfirmState({ kind: "parent", id: relationId, label: "Отвязать родителя от ученика? Родитель потеряет доступ к данным ученика." });
  }

  const memberGroupIds = new Set((data.groups ?? []).map((g: any) => g.id));
  const availableGroups = (groupsApi.data?.items ?? []).filter((g: any) => !memberGroupIds.has(g.id) && g.is_active);

  return (
    <div className="animate-fade-up">
      <Link href="/students" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {role === "PARENT" ? "Мои дети" : "Все ученики"}
      </Link>

      <Card className="relative mb-5 overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={data.fullName} color={data.avatarColor} size={76} className="text-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{data.fullName}</h1>
              {data.isActive ? <Badge tone="success">Активен</Badge> : <Badge tone="muted">Архив</Badge>}
              {data.grade && <Badge tone="secondary">{data.grade}</Badge>}
            </div>
            <p className="mt-1 break-all text-sm text-muted">
              {data.email}
              {data.phone ? ` · ${data.phone}` : ""}
              {data.branch ? ` · ${data.branch}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <LevelPill level={lvl.level.level} name={lvl.level.name} xp={lvl.xp} />
              <span className="text-xs text-muted">
                {lvl.next ? `до следующего уровня ${fmtNum(lvl.xpToNext)} XP` : "максимальный уровень"}
              </span>
            </div>
            <ProgressBar className="mt-3 max-w-lg" value={lvl.progress} />
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            {canAward && (
              <Button icon={<Star className="h-4 w-4" />} onClick={() => setXpOpen(true)}>
                Начислить XP
              </Button>
            )}
            {canManage && (
              <>
                <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={openEdit}>
                  Редактировать
                </Button>
                <Button
                  variant={data.isActive ? "danger" : "secondary"}
                  icon={data.isActive ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  onClick={() =>
                    setConfirmState({
                      kind: "archive",
                      id,
                      label: data.isActive
                        ? `Перевести ученика «${data.fullName}» в архив? История и XP сохранятся.`
                        : `Восстановить ученика «${data.fullName}» из архива?`,
                    })
                  }
                >
                  {data.isActive ? "В архив" : "Восстановить"}
                </Button>
              </>
            )}
            {data.portfolio && (can("portfolio.viewAny") || can("portfolio.manageOwn")) && (
              <Link href={`/portfolio?studentId=${id}`} className="btn-secondary">
                <FolderKanban className="h-4 w-4" /> Портфолио
              </Link>
            )}
          </div>
        </div>
      </Card>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Посещаемость" value={`${s.attendanceRate}%`} hint={`пропусков: ${s.absent} · опозданий: ${s.late} · серия: ${s.currentStreak}`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Задания" value={`${s.assignmentsReviewed}/${s.assignmentsSubmitted}`} hint="проверено / сдано" icon={<BookOpen className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Достижения" value={(data.achievements ?? []).length} hint={`макс. серия: ${s.maxStreak} занятий`} icon={<Award className="h-5 w-5" />} tone="warning" />
        <StatCard label="Проекты и модули" value={`${s.projects} / ${s.modulesCompleted}`} hint="проектов в портфолио / модулей пройдено" icon={<FolderKanban className="h-5 w-5" />} tone="accent" />
      </div>

      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: "Обзор" },
          { value: "attendance", label: "Посещаемость", count: (data.attendance ?? []).length },
          { value: "assignments", label: "Задания", count: (assignmentsApi.data?.items ?? []).length },
          { value: "xp", label: "Реестр XP" },
          { value: "achievements", label: "Достижения", count: (data.achievements ?? []).length },
          { value: "portfolio", label: "Портфолио" },
          { value: "parents", label: "Родители", count: (data.parents ?? []).length },
        ]}
      />

      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionTitle
              title="Группы"
              sub="Учебные группы, в которых состоит ученик"
              action={
                canManage ? (
                  <Button variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setGroupOpen(true)}>
                    В группу
                  </Button>
                ) : undefined
              }
            />
            {data.groups.length === 0 ? (
              <EmptyState icon={<Users className="h-5 w-5" />} title="Не состоит в группах" text="Добавьте ученика в группу, чтобы он получал задания и расписание." className="py-8" />
            ) : (
              <div className="space-y-2.5">
                {data.groups.map((g: any) => (
                  <div key={g.id} className="flex items-center gap-3 rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
                    <span className="h-10 w-1.5 rounded-full" style={{ background: g.color || "#7867FF" }} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/groups/${g.id}`} className="truncate font-medium hover:text-accent">
                        {g.name}
                      </Link>
                      <p className="truncate text-xs text-muted">{g.course || "Курс не назначен"}{g.teacher ? ` · ${g.teacher}` : ""}</p>
                    </div>
                    {canManage && (
                      <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => setConfirmState({ kind: "group", id: g.id, label: `Исключить ученика из группы «${g.name}»?` })} aria-label="Исключить из группы" title="Исключить из группы">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle title="Пройденные модули" sub="Завершённые модули курсов" />
            {data.moduleCompletions.length === 0 ? (
              <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Модули ещё не завершены" className="py-8" />
            ) : (
              <div className="divide-line">
                {data.moduleCompletions.map((m: any) => (
                  <div key={`${m.module_id}-${m.completed_at}`} className="flex items-center gap-3 py-3 first:pt-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success/15 text-success">
                      <BookOpen className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{m.title}</p>
                      <p className="truncate text-xs text-muted">{m.course}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{fmtDateTime(m.completed_at)}</span>
                  </div>
                ))}
              </div>
            )}
            {data.notes && (
              <>
                <div className="my-4 h-px bg-line/10" />
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Заметки администратора</p>
                <p className="mt-1.5 whitespace-pre-line text-sm text-muted">{data.notes}</p>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === "assignments" && (
        <Card>
          <SectionTitle title="Задания ученика" sub="Текущие и проверенные задания по группам" />
          {(assignmentsApi.data?.items ?? []).length === 0 ? (
            <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Заданий пока нет" />
          ) : (
            <div className="space-y-2.5">
              {(assignmentsApi.data?.items ?? []).map((a: any) => (
                <Link key={a.id} href={`/assignments?open=${a.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-elevated/40 p-3.5 hover:border-primary/40">
                  <div className="min-w-0">
                    <div className="font-medium text-ink">{a.title}</div>
                    <div className="text-xs text-muted">{a.group_name}{a.due_at ? ` · до ${fmtDateTime(a.due_at)}` : ""}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="primary">+{a.xp_reward} XP</Badge>
                    {a.submission_status === "REVIEWED" ? (
                      <Badge tone="success">Проверено{a.score != null ? ` (${a.score}/100)` : ""}</Badge>
                    ) : a.submission_status === "SUBMITTED" ? (
                      <Badge tone="accent">На проверке</Badge>
                    ) : a.submission_status === "RETURNED" ? (
                      <Badge tone="warning">На доработке</Badge>
                    ) : (
                      <Badge tone="muted">Не сдано</Badge>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "attendance" && (
        <Card padded={false}>
          {data.attendance.length === 0 ? (
            <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="Отметок пока нет" />
          ) : (
            <div className="table-wrap">
              <table className="w-full min-w-[620px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">Дата</th>
                    <th className="th">Группа</th>
                    <th className="th">Тема</th>
                    <th className="th">Статус</th>
                    <th className="th">Комментарий</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {data.attendance.map((r: any, i: number) => (
                    <tr key={i} className="row-hover">
                      <td className="td">{fmtDateTime(r.starts_at)}</td>
                      <td className="td text-muted">{r.group_name}</td>
                      <td className="td text-muted">{r.topic || "—"}</td>
                      <td className="td"><AttendanceBadge status={r.status} /></td>
                      <td className="td text-muted">{r.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "xp" && (
        <Card padded={false}>
          {data.xpHistory.length === 0 ? (
            <EmptyState icon={<Star className="h-5 w-5" />} title="XP пока не начислялись" />
          ) : (
            <div className="table-wrap">
              <table className="w-full min-w-[640px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">Дата</th>
                    <th className="th">Причина</th>
                    <th className="th">Источник</th>
                    <th className="th text-right">XP</th>
                    <th className="th">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {data.xpHistory.map((x: any) => (
                    <tr key={x.id} className={cn("row-hover", (x.revoked_at || x.amount < 0) && "opacity-70")}>
                      <td className="td text-muted">{fmtDateTime(x.created_at)}</td>
                      <td className="td">{x.reason}</td>
                      <td className="td text-muted">{SRC[x.source_type] ?? x.source_type}</td>
                      <td className={cn("td text-right font-semibold", x.amount > 0 ? "text-success" : "text-danger")}>
                        {x.amount > 0 ? "+" : ""}{x.amount}
                      </td>
                      <td className="td">
                        {x.revoked_at ? <Badge tone="danger">Отменено</Badge> : x.compensates_id ? <Badge tone="warning">Корректировка</Badge> : <Badge tone="success">Активно</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-line/10 px-4 py-3 text-[11px] text-muted">
            Реестр XP — append-only. Отмена начисления не удаляет запись, а создаёт компенсирующую. Баланс: <span className="font-semibold text-ink">{fmtNum(lvl.xp)} XP</span>.
          </p>
        </Card>
      )}

      {tab === "achievements" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data.achievements ?? []).length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-3">
              <EmptyState icon={<Award className="h-5 w-5" />} title="Достижений пока нет" text="Достижения выдаются автоматически за посещаемость, задания, модули и проекты." />
            </Card>
          ) : (
            data.achievements.map((a: any) => (
              <Card key={a.id} className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                  <Award className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{a.name}</p>
                    <RarityBadge rarity={a.rarity} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{a.description}</p>
                  <p className="mt-2 text-[11px] text-muted">{fmtRelative(a.awarded_at)} · +{a.xp_reward} XP</p>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "portfolio" && (
        <Card>
          {!data.portfolio ? (
            <EmptyState icon={<FolderKanban className="h-5 w-5" />} title="Портфолио не создано" />
          ) : (
            <>
              <SectionTitle
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    Портфолио
                    {data.portfolio.is_public === 1 ? <Badge tone="success">Опубликовано</Badge> : data.portfolio.is_public === 2 ? <Badge tone="warning">На модерации</Badge> : <Badge tone="muted">Приватное</Badge>}
                  </span>
                }
                sub={data.portfolio.headline || "Заголовок не указан"}
                action={
                  <Link href={`/portfolio?studentId=${id}`} className="btn-secondary btn-sm">
                    Открыть
                  </Link>
                }
              />
              {data.portfolio.bio && <p className="mb-4 whitespace-pre-line text-sm text-muted">{data.portfolio.bio}</p>}
              {data.portfolio.projects.length === 0 ? (
                <EmptyState icon={<FolderKanban className="h-5 w-5" />} title="Проектов пока нет" className="py-8" />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.portfolio.projects.map((p: any) => (
                    <div key={p.id} className="rounded-2xl border border-line/12 bg-ink/[0.025] p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.category && <Badge tone="accent">{p.category}</Badge>}
                        {p.status === "PUBLISHED" && p.is_visible ? <Badge tone="success">Видимый</Badge> : <Badge tone="muted">Черновик / скрыт</Badge>}
                      </div>
                      <p className="mt-2.5 font-medium">{p.title}</p>
                      {p.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{p.description}</p>}
                      {p.technologies && <p className="mt-2 font-mono text-[11px] text-muted">{p.technologies}</p>}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {tab === "parents" && (
        <Card>
          <SectionTitle
            title="Родители"
            sub="Родитель видит только привязанных к нему детей"
            action={
              canManage ? (
                <Button variant="secondary" size="sm" icon={<UserPlus className="h-3.5 w-3.5" />} onClick={() => setParentOpen(true)}>
                  Привязать родителя
                </Button>
              ) : undefined
            }
          />
          {data.parents.length === 0 ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="Родители не привязаны" text="Привяжите родителя, чтобы он получал уведомления о пропусках и видел прогресс ученика." className="py-8" />
          ) : (
            <div className="divide-line">
              {data.parents.map((p: any) => (
                <div key={p.relation_id} className="flex items-center gap-3 py-3.5 first:pt-0">
                  <Avatar name={p.full_name} color="#F472B6" size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.full_name} <span className="ml-1 text-xs font-normal text-muted">· {p.relation === "mother" ? "мать" : p.relation === "father" ? "отец" : "родитель"}</span></p>
                    <p className="truncate text-xs text-muted">{p.email}{p.phone ? ` · ${p.phone}` : ""}</p>
                  </div>
                  {canManage && (
                    <button className="btn-icon text-muted hover:text-danger" onClick={() => void unlinkParent(p.relation_id)} aria-label="Отвязать" title="Отвязать">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Edit modal */}
      <Modal open={editOpen} onClose={() => !busy && setEditOpen(false)} title="Редактировать ученика" size="lg" footer={<><Button variant="ghost" onClick={() => setEditOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void saveEdit()} loading={busy}>Сохранить</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ФИО" required className="sm:col-span-2"><input className="input" value={edit.fullName} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
          <Field label="Email" required><input className="input" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
          <Field label="Телефон"><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
          <Field label="Класс / уровень"><input className="input" value={edit.grade} onChange={(e) => setEdit({ ...edit, grade: e.target.value })} /></Field>
          <Field label="Дата рождения"><input className="input" type="date" value={edit.birthDate} onChange={(e) => setEdit({ ...edit, birthDate: e.target.value })} /></Field>
          <Field label="Заметки" className="sm:col-span-2"><textarea className="input min-h-[84px]" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
        </div>
      </Modal>

      {/* Award XP */}
      <Modal open={xpOpen} onClose={() => !busy && setXpOpen(false)} title={`Начислить XP · ${data.fullName}`} subtitle="Начисление попадёт в append-only реестр и пересчитает достижения" footer={<><Button variant="ghost" onClick={() => setXpOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void awardXp()} loading={busy} icon={<Star className="h-4 w-4" />}>Начислить</Button></>}>
        <div className="space-y-4">
          <Field label="Количество XP" required hint="От 1 до 500 XP за одно начисление">
            <input className="input" type="number" min={1} max={500} value={xpForm.amount} onChange={(e) => setXpForm({ ...xpForm, amount: Number(e.target.value) })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {[10, 20, 25, 50, 100].map((n) => (
              <button key={n} type="button" className={cn("rounded-lg border px-2.5 py-1 text-xs font-medium", xpForm.amount === n ? "border-primary/50 bg-primary/15 text-accent" : "border-line/20 text-muted hover:text-ink")} onClick={() => setXpForm({ ...xpForm, amount: n })}>
                +{n}
              </button>
            ))}
          </div>
          <Field label="Причина" required hint="Например: победа в хакатоне, помощь группе, активность на занятии">
            <input className="input" value={xpForm.reason} onChange={(e) => setXpForm({ ...xpForm, reason: e.target.value })} placeholder="За что начисляется XP" />
          </Field>
        </div>
      </Modal>

      {/* Add to group */}
      <Modal open={groupOpen} onClose={() => !busy && setGroupOpen(false)} title="Добавить в группу" footer={<><Button variant="ghost" onClick={() => setGroupOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void addGroup()} loading={busy} disabled={!groupSel}>Добавить</Button></>}>
        {availableGroups.length === 0 ? (
          <p className="text-sm text-muted">Нет доступных групп для добавления. Проверьте, что группы активны и в них есть свободные места.</p>
        ) : (
          <div className="space-y-2">
            {availableGroups.map((g: any) => (
              <button key={g.id} type="button" onClick={() => setGroupSel(String(g.id))} className={cn("flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-all", groupSel === String(g.id) ? "border-primary/50 bg-primary/10" : "border-line/15 hover:border-primary/30")}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{g.name}</span>
                  <span className="block truncate text-xs text-muted">{g.course || "Курс не назначен"}</span>
                </span>
                <span className="shrink-0 text-xs text-muted">{g.members}/{g.capacity}</span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      {/* Link parent */}
      <Modal open={parentOpen} onClose={() => !busy && setParentOpen(false)} title="Привязать родителя" size="lg" footer={<><Button variant="ghost" onClick={() => setParentOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void linkParent()} loading={busy}>Привязать</Button></>}>
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["new", "existing"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setParentForm({ ...parentForm, mode: m })} className={cn("flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all", parentForm.mode === m ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
                {m === "new" ? "Новый родитель" : "Существующий родитель (по ID)"}
              </button>
            ))}
          </div>
          {parentForm.mode === "new" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ФИО родителя" required className="sm:col-span-2"><input className="input" value={parentForm.fullName} onChange={(e) => setParentForm({ ...parentForm, fullName: e.target.value })} /></Field>
              <Field label="Email (логин)" required><input className="input" type="email" value={parentForm.email} onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })} /></Field>
              <Field label="Пароль" required hint="Минимум 8 символов"><input className="input" value={parentForm.password} onChange={(e) => setParentForm({ ...parentForm, password: e.target.value })} /></Field>
            </div>
          ) : (
            <Field label="ID родителя" required hint="ID из карточки пользователя (роль «Родитель»)">
              <input className="input" type="number" value={parentForm.parentId} onChange={(e) => setParentForm({ ...parentForm, parentId: e.target.value })} placeholder="Например, 12" />
            </Field>
          )}
          <Field label="Кем является">
            <select className="input" value={parentForm.relation} onChange={(e) => setParentForm({ ...parentForm, relation: e.target.value })}>
              <option value="parent">Родитель</option>
              <option value="mother">Мать</option>
              <option value="father">Отец</option>
              <option value="guardian">Опекун</option>
            </select>
          </Field>
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => !busy && setConfirmState(null)}
        onConfirm={runConfirmedAction}
        loading={busy}
        title="Подтвердите действие"
        confirmLabel="Подтвердить"
        tone={confirmState?.kind === "archive" && !data.isActive ? "primary" : "danger"}
        message={confirmState?.label ?? ""}
      />
    </div>
  );
}
