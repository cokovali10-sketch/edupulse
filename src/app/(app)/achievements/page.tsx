"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  BookOpen,
  Code2,
  Crown,
  Flame,
  Medal,
  Pencil,
  Plus,
  Rocket,
  Sparkles,
  Star,
  Target,
  Trash2,
  TrendingDown,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtNum, fmtRelative, RARITY, SOURCE_RU } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { MEDIA } from "@/lib/media";
import { useToast } from "@/components/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  PageLoader,
  Pagination,
  ProgressBar,
  RarityBadge,
  SafeImage,
  SectionTitle,
  Select,
  StatCard,
  Switch,
  TableSkeleton,
  Tabs,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  award: Award,
  star: Star,
  trophy: Trophy,
  flame: Flame,
  zap: Zap,
  target: Target,
  book: BookOpen,
  code: Code2,
  rocket: Rocket,
  medal: Medal,
  crown: Crown,
  sparkles: Sparkles,
};

function AchIcon({ name, className }: { name: string; className?: string }) {
  const I = ICONS[name] ?? Award;
  return <I className={className} />;
}

type Tab = "catalog" | "earned" | "manage" | "xp";

export default function AchievementsPage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем достижения…" />}>
      <AchievementsInner />
    </Suspense>
  );
}

function AchievementsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { role, can, loading: meLoading } = useMe();
  const isStaff = role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER";
  const canManage = can("achievements.manage");
  const canAward = can("xp.award") && isStaff;
  const canRevoke = can("xp.adjust");

  const initialTab = (params.get("tab") as Tab | null) ?? "catalog";
  const [tab, setTab] = useState<Tab>(initialTab === "manage" && !canManage ? "catalog" : initialTab);

  const [studentId, setStudentId] = useState(params.get("studentId") ?? "");
  const [pendingEdit, setPendingEdit] = useState<any | null>(null);
  const students = useApi<{ items: any[] }>(isStaff || role === "PARENT" ? "/api/students?page=1&size=100" : null);

  function changeTab(t: Tab) {
    setTab(t);
    const q = new URLSearchParams();
    if (t !== "catalog") q.set("tab", t);
    if (studentId && isStaff) q.set("studentId", studentId);
    router.replace(`/achievements${q.toString() ? `?${q.toString()}` : ""}`);
  }

  const achUrl = `/api/achievements${studentId && (isStaff || role === "PARENT") ? `?studentId=${studentId}` : ""}`;
  const ach = useApi<any>(meLoading ? null : achUrl);

  if (meLoading) return <PageLoader label="Загружаем достижения…" />;

  const catalog: any[] = ach.data?.catalog ?? [];
  const earned: any[] = ach.data?.earned ?? [];
  const earnedIds = new Set(earned.map((e) => e.achievement_id ?? e.id));
  const canSeeEarned = role === "STUDENT" || role === "PARENT" || Boolean(studentId) || role === "TEACHER";

  const tabs: { value: Tab; label: string; count?: number }[] = [{ value: "catalog", label: "Каталог", count: catalog.length }];
  if (canSeeEarned) tabs.push({ value: "earned", label: role === "STUDENT" ? "Мои достижения" : "Полученные", count: earned.length });
  if (canManage) tabs.push({ value: "manage", label: "Управление" });
  tabs.push({ value: "xp", label: "Реестр XP" });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Развитие"
        title="Достижения и XP"
        sub={
          role === "STUDENT"
            ? "Автоматические награды за посещаемость, задания, модули и проекты. XP начисляется только через защищённый реестр — без двойных начислений."
            : role === "PARENT"
              ? "Достижения и XP ваших детей: за что начислены баллы и какие награды уже получены."
              : "Система мотивации центра: каталог достижений, автовыдача по условиям и append-only реестр XP с компенсирующими записями."
        }
      />

      <Tabs className="mb-5" value={tab} onChange={changeTab} tabs={tabs} />

      {tab === "catalog" && (
        <CatalogTab
          ach={ach}
          catalog={catalog}
          earnedIds={earnedIds}
          showEarned={role === "STUDENT" || Boolean(studentId) || role === "PARENT"}
          isStaff={isStaff}
          canManage={canManage}
          studentId={studentId}
          setStudentId={(v) => {
            setStudentId(v);
            const q = new URLSearchParams();
            q.set("tab", "catalog");
            if (v) q.set("studentId", v);
            router.replace(`/achievements?${q.toString()}`);
          }}
          students={students.data?.items ?? []}
          onEdit={(a) => {
            setPendingEdit(a);
            changeTab("manage");
          }}
        />
      )}

      {tab === "earned" && <EarnedTab ach={ach} earned={earned} role={role} studentId={studentId} setStudentId={setStudentId} students={students.data?.items ?? []} isStaff={isStaff} />}

      {tab === "manage" && canManage && <ManageTab catalog={catalog} onChanged={ach.reload} toast={toast} editItem={pendingEdit} onEditHandled={() => setPendingEdit(null)} />}

      {tab === "xp" && <XpLedgerTab role={role} isStaff={isStaff} canAward={canAward} canRevoke={canRevoke} students={students.data?.items ?? []} studentId={studentId} setStudentId={setStudentId} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalog
// ─────────────────────────────────────────────────────────────────────────────

function CatalogTab({
  ach,
  catalog,
  earnedIds,
  showEarned,
  isStaff,
  canManage,
  studentId,
  setStudentId,
  students,
  onEdit,
}: {
  ach: any;
  catalog: any[];
  earnedIds: Set<number>;
  showEarned: boolean;
  isStaff: boolean;
  canManage: boolean;
  studentId: string;
  setStudentId: (v: string) => void;
  students: any[];
  onEdit: (a: any) => void;
}) {
  const [cat, setCat] = useState("all");
  if (ach.loading && !ach.data) return <Card><TableSkeleton rows={5} /></Card>;
  if (ach.error && !ach.data) return <ErrorState message={ach.error} onRetry={ach.reload} />;

  const selected = students.find((s) => String(s.id) === studentId);
  const progressMap: Record<number, { current: number; target: number; percent: number; category: string }> = ach.data?.progress ?? {};
  const visibleCatalog = cat === "all" ? catalog : catalog.filter((c) => (c.category || progressMap[c.id]?.category || "general") === cat);

  return (
    <>
      <Card padded={false} className="mb-5 overflow-hidden">
        <div className="grid items-center md:grid-cols-[1fr_280px]">
          <div className="p-5">
            <p className="eyebrow text-accent">Система мотивации</p>
            <h2 className="mt-1 font-display text-lg font-bold">Достижения выдаются за реальные результаты</h2>
            <p className="mt-1 text-xs text-muted">Посещения, серии занятий, сданные задания, завершённые модули и проекты портфолио автоматически открывают награды и приносят XP.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Все категории"],
                  ["attendance", "Посещаемость"],
                  ["learning", "Обучение"],
                  ["projects", "Проекты"],
                  ["progress", "Уровни и XP"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCat(k)}
                  className={cn("rounded-lg px-2.5 py-1 text-xs font-medium transition-colors", cat === k ? "bg-primary text-white" : "bg-elevated text-muted hover:text-ink")}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="relative hidden h-40 md:block">
            <SafeImage src={MEDIA.achievementInnovation.url} alt={MEDIA.achievementInnovation.alt} className="h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/35 to-transparent" />
          </div>
        </div>
      </Card>
      {isStaff && students.length > 0 && (
        <Card className="mb-5" padded={false}>
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Посмотреть прогресс ученика</p>
              <p className="text-xs text-muted">Отметьте, какие достижения уже получены, и посмотрите, сколько осталось до следующих.</p>
            </div>
            <Select className="sm:w-72" value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Выбрать ученика">
              <option value="">Без выбора ученика</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}{s.grade ? ` · ${s.grade}` : ""}
                </option>
              ))}
            </Select>
          </div>
        </Card>
      )}

      {!isStaff && roleIsParent(showEarned) && students.length > 1 && (
        <Card className="mb-5" padded={false}>
          <div className="p-4">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Выбрать ребёнка" className="sm:w-72">
              <option value="">Все дети</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </Select>
          </div>
        </Card>
      )}

      {isStaff && ach.data?.recent && studentId === "" && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Достижений в каталоге" value={catalog.length} hint={`активных: ${catalog.filter((c) => c.is_active).length}`} icon={<Award className="h-5 w-5" />} tone="primary" />
          <StatCard label="Всего выдано" value={fmtNum(ach.data.totalAwarded ?? 0)} hint="за всё время" icon={<Trophy className="h-5 w-5" />} tone="warning" />
          <StatCard label="Самые популярные" value={[...catalog].sort((a, b) => b.earned_count - a.earned_count)[0]?.name ?? "—"} hint="по числу получений" icon={<Star className="h-5 w-5" />} tone="accent" />
        </div>
      )}

      {showEarned && studentId && (
        <div className="mb-4 flex items-center gap-2 text-sm text-muted">
          <Users className="h-4 w-4" />
          Ученик: <span className="font-medium text-ink">{selected?.full_name ?? ach.data?.studentName ?? "выбранный ученик"}</span>
          <span>· получено {earnedIds.size} из {catalog.length}</span>
        </div>
      )}

      {visibleCatalog.length === 0 ? (
        <Card>
          <EmptyState icon={<Award className="h-5 w-5" />} title="Достижений пока нет" text={canManage ? "Создайте достижение во вкладке «Управление» или выберите другую категорию." : "В этой категории пока нет достижений."} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleCatalog.map((a) => {
            const earned = showEarned && earnedIds.has(a.id);
            const prog = progressMap[a.id];
            return (
              <Card key={a.id} className={cn("relative overflow-hidden", earned && "border-success/30", !a.is_active && "opacity-60")}>
                {earned && <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-success/20 blur-2xl" />}
                <div className="relative flex items-start gap-3">
                  <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", earned ? "bg-success/15 text-success" : "bg-warning/15 text-warning")}>
                    <AchIcon name={a.icon} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-semibold leading-snug">{a.name}</p>
                      <RarityBadge rarity={a.rarity} />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{a.description}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/10 pt-3 text-xs">
                  <span className="text-muted">
                    Условие: {a.condition_value} × {conditionLabel(ach.data?.conditionTypes, a.condition_type)}
                  </span>
                  <Badge tone="primary">+{a.xp_reward} XP</Badge>
                </div>
                {prog && (
                  <div className="mt-2.5 space-y-1">
                    <div className="flex justify-between text-[11px] text-muted">
                      <span>Прогресс</span>
                      <span>{Math.min(prog.current, prog.target)} / {prog.target} ({prog.percent}%)</span>
                    </div>
                    <ProgressBar value={earned ? 100 : prog.percent} tone={earned ? "success" : "accent"} />
                  </div>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                  <span>
                    {typeof a.earned_count === "number" ? `Получили: ${a.earned_count} учеников` : earned ? "Получено" : "Ещё не получено"}
                    {!a.is_active ? " · отключено" : ""}
                  </span>
                  {earned && <Badge tone="success">Есть</Badge>}
                </div>
                {canManage && (
                  <div className="mt-3">
                    <Button variant="secondary" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => onEdit(a)}>
                      Редактировать
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {isStaff && ach.data?.recent && ach.data.recent.length > 0 && studentId === "" && (
        <Card className="mt-6">
          <SectionTitle title="Последние награды" sub="Кто и когда получил достижение" />
          <div className="divide-line">
            {ach.data.recent.map((r: any) => (
              <div key={r.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                  <AchIcon name={r.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.name} <span className="font-normal text-muted">· {r.student_name}</span></p>
                  <p className="text-[11px] text-muted">{fmtRelative(r.awarded_at)} · {fmtDateTime(r.awarded_at)}</p>
                </div>
                <Link href={`/achievements?studentId=${r.student_id}`} className="link shrink-0 text-xs">Профиль</Link>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function roleIsParent(showEarned: boolean) {
  return showEarned;
}

function conditionLabel(types: { type: string; label: string }[] | undefined, type: string) {
  return types?.find((t) => t.type === type)?.label ?? type;
}

// ─────────────────────────────────────────────────────────────────────────────
// Earned
// ─────────────────────────────────────────────────────────────────────────────

function EarnedTab({ ach, earned, role, studentId, setStudentId, students, isStaff }: { ach: any; earned: any[]; role: string; studentId: string; setStudentId: (v: string) => void; students: any[]; isStaff: boolean }) {
  if (ach.loading && !ach.data) return <Card><TableSkeleton rows={4} /></Card>;
  if (ach.error && !ach.data) return <ErrorState message={ach.error} onRetry={ach.reload} />;
  if (role === "PARENT" && !studentId && students.length > 1) {
    return (
      <>
        <Card className="mb-5" padded={false}>
          <div className="p-4">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Выбрать ребёнка" className="sm:w-72">
              <option value="">Все дети</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </Select>
          </div>
        </Card>
        <ParentEarnedAll students={students.filter((s) => s.is_active)} />
      </>
    );
  }
  if (isStaff && !studentId) {
    return (
      <Card>
        <EmptyState icon={<Award className="h-5 w-5" />} title="Выберите ученика" text="Чтобы увидеть полученные достижения, выберите ученика во вкладке «Каталог»." action={<Link href="/students" className="btn-secondary btn-sm">К списку учеников</Link>} />
      </Card>
    );
  }
  if (earned.length === 0) {
    return (
      <Card>
        <EmptyState icon={<Award className="h-5 w-5" />} title="Достижений пока нет" text="Достижения выдаются автоматически: посещайте занятия, сдавайте задания и завершайте модули — и награды появятся здесь." />
      </Card>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {earned.map((e) => (
        <Card key={e.id} className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-warning/20 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warning/15 text-warning">
              <AchIcon name={e.icon} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-semibold leading-snug">{e.name}</p>
                <RarityBadge rarity={e.rarity} />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">{e.description}</p>
              <p className="mt-2 text-[11px] text-muted">{fmtDateTime(e.awarded_at)} · {fmtRelative(e.awarded_at)}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ParentEarnedAll({ students }: { students: any[] }) {
  if (students.length === 0) {
    return <Card><EmptyState icon={<Users className="h-5 w-5" />} title="Дети не привязаны" text="Обратитесь к администратору центра, чтобы привязать ребёнка к вашему аккаунту." /></Card>;
  }
  return (
    <div className="space-y-5">
      {students.map((s) => (
        <ChildEarned key={s.id} student={s} />
      ))}
    </div>
  );
}

function ChildEarned({ student }: { student: any }) {
  const { data, loading, error, reload } = useApi<any>(`/api/achievements?studentId=${student.id}`);
  const earned: any[] = data?.earned ?? [];
  return (
    <Card>
      <SectionTitle
        title={<span className="inline-flex items-center gap-2"><Avatar name={student.full_name} color={student.avatar_color} size={28} /> {student.full_name}</span>}
        sub={student.grade || undefined}
        action={<Link href={`/students/${student.id}`} className="link text-xs">Профиль ученика</Link>}
      />
      {loading && !data ? (
        <TableSkeleton rows={2} />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : earned.length === 0 ? (
        <p className="py-3 text-sm text-muted">Достижений пока нет — всё впереди!</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {earned.map((e) => (
            <span key={e.id} className="inline-flex items-center gap-2 rounded-xl border border-warning/25 bg-warning/[0.07] px-3 py-2 text-sm">
              <AchIcon name={e.icon} className="h-4 w-4 text-warning" />
              <span className="font-medium">{e.name}</span>
              <span className="text-[11px] text-muted">{fmtDateTime(e.awarded_at)}</span>
            </span>
          ))}
        </div>
      )}
      {data?.catalog && (
        <p className="mt-3 text-xs text-muted">Получено {earned.length} из {data.catalog.length} достижений каталога.</p>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Manage (admins)
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_ACH = {
  id: 0,
  name: "",
  description: "",
  icon: "award",
  rarity: "common",
  conditionType: "ATTENDANCE_COUNT",
  conditionValue: 10,
  xpReward: 20,
  isActive: true,
};

function ManageTab({
  catalog,
  onChanged,
  toast,
  editItem,
  onEditHandled,
}: {
  catalog: any[];
  onChanged: () => void;
  toast: ReturnType<typeof useToast>;
  editItem?: any | null;
  onEditHandled?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ACH);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conditionTypes, setConditionTypes] = useState<{ type: string; label: string }[]>([]);

  useEffect(() => {
    // Condition types come from the achievements GET response; fetch once.
    api.get<any>("/api/achievements")
      .then((d) => setConditionTypes(d.conditionTypes ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editItem) return;
    setForm({
      id: editItem.id,
      name: editItem.name,
      description: editItem.description,
      icon: editItem.icon || "award",
      rarity: editItem.rarity || "common",
      conditionType: editItem.condition_type,
      conditionValue: editItem.condition_value,
      xpReward: editItem.xp_reward,
      isActive: Boolean(editItem.is_active),
    });
    setError(null);
    setOpen(true);
    onEditHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editItem]);

  function openCreate() {
    setForm(EMPTY_ACH);
    setError(null);
    setOpen(true);
  }

  async function save() {
    setError(null);
    if (form.name.trim().length < 2 || form.description.trim().length < 2) {
      setError("Укажите название и описание достижения");
      return;
    }
    setBusy(true);
    try {
      const body = {
        name: form.name,
        description: form.description,
        icon: form.icon,
        rarity: form.rarity,
        conditionType: form.conditionType,
        conditionValue: Number(form.conditionValue) || 1,
        xpReward: Number(form.xpReward) || 0,
        isActive: form.isActive,
      };
      if (form.id) await api.patch(`/api/achievements/${form.id}`, body);
      else await api.post("/api/achievements", body);
      toast.success(form.id ? "Достижение обновлено" : "Достижение создано и применено к ученикам центра");
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(a: any) {
    if (!confirm(`Удалить достижение «${a.name}»? Если оно уже выдано ученикам, удаление невозможно — отключите его.`)) return;
    try {
      await api.del(`/api/achievements/${a.id}`);
      toast.success("Достижение удалено");
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function toggle(a: any) {
    try {
      await api.patch(`/api/achievements/${a.id}`, { isActive: !a.is_active });
      toast.success(a.is_active ? "Достижение отключено" : "Достижение включено");
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">
          Достижения выдаются автоматически при выполнении условия и начисляют XP один раз. Уже выданное достижение нельзя удалить — только отключить, чтобы сохранить историю учеников.
        </p>
        <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Создать достижение</Button>
      </div>

      {catalog.length === 0 ? (
        <Card><EmptyState icon={<Award className="h-5 w-5" />} title="Каталог пуст" text="Создайте первое достижение." action={<Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Создать достижение</Button>} /></Card>
      ) : (
        <Card padded={false}>
          <div className="table-wrap">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-line/10">
                <tr>
                  <th className="th">Достижение</th>
                  <th className="th">Редкость</th>
                  <th className="th">Условие</th>
                  <th className="th">XP</th>
                  <th className="th">Выдано</th>
                  <th className="th">Активно</th>
                  <th className="th text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/8">
                {catalog.map((a) => (
                  <tr key={a.id} className={cn("row-hover", !a.is_active && "opacity-60")}>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning"><AchIcon name={a.icon} className="h-4 w-4" /></span>
                        <div className="min-w-0">
                          <p className="font-medium">{a.name}</p>
                          <p className="max-w-[320px] truncate text-xs text-muted">{a.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td"><RarityBadge rarity={a.rarity} /></td>
                    <td className="td text-xs text-muted">{a.condition_value} × {conditionLabel(conditionTypes, a.condition_type)}</td>
                    <td className="td font-semibold text-accent">+{a.xp_reward}</td>
                    <td className="td">{a.earned_count}</td>
                    <td className="td"><Switch checked={Boolean(a.is_active)} onChange={() => void toggle(a)} label={`Активность ${a.name}`} /></td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button className="btn-icon h-8 w-8" onClick={() => { setForm({ id: a.id, name: a.name, description: a.description, icon: a.icon || "award", rarity: a.rarity || "common", conditionType: a.condition_type, conditionValue: a.condition_value, xpReward: a.xp_reward, isActive: Boolean(a.is_active) }); setError(null); setOpen(true); }} aria-label={`Редактировать ${a.name}`} title="Редактировать"><Pencil className="h-3.5 w-3.5" /></button>
                        <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => void remove(a)} aria-label={`Удалить ${a.name}`} title="Удалить"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={form.id ? "Редактировать достижение" : "Новое достижение"}
        subtitle="При создании достижение сразу проверяется для всех учеников центра"
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Отмена</Button><Button onClick={() => void save()} loading={busy}>{form.id ? "Сохранить" : "Создать"}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название" required className="sm:col-span-2"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Например, Первые 10 занятий" maxLength={100} /></Field>
          <Field label="Описание" required className="sm:col-span-2"><textarea className="input min-h-[72px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="За что выдаётся достижение" maxLength={500} /></Field>
          <Field label="Иконка">
            <div className="flex flex-wrap gap-1.5 pt-1">
              {Object.keys(ICONS).map((k) => {
                const I = ICONS[k];
                return (
                  <button key={k} type="button" onClick={() => setForm({ ...form, icon: k })} className={cn("flex h-9 w-9 items-center justify-center rounded-xl border transition-all", form.icon === k ? "border-primary/60 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")} aria-label={`Иконка ${k}`} aria-pressed={form.icon === k}>
                    <I className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Редкость">
            <select className="input" value={form.rarity} onChange={(e) => setForm({ ...form, rarity: e.target.value })}>
              {Object.entries(RARITY).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Тип условия">
            <select className="input" value={form.conditionType} onChange={(e) => setForm({ ...form, conditionType: e.target.value })}>
              {(conditionTypes.length ? conditionTypes : [{ type: form.conditionType, label: form.conditionType }]).map((c) => (
                <option key={c.type} value={c.type}>{c.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Порог условия" hint="Например: 10 занятий, 3 проекта, 500 XP">
            <input className="input" type="number" min={1} max={100000} value={form.conditionValue} onChange={(e) => setForm({ ...form, conditionValue: Number(e.target.value) })} />
          </Field>
          <Field label="Награда XP" hint="0–500 XP, начисляется один раз">
            <input className="input" type="number" min={0} max={500} value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: Number(e.target.value) })} />
          </Field>
          <div className="flex items-end pb-2 sm:col-span-2">
            <Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Достижение активно (участвует в автовыдаче)" />
          </div>
          {error && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{error}</div>}
        </div>
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// XP ledger
// ─────────────────────────────────────────────────────────────────────────────

function XpLedgerTab({
  role,
  isStaff,
  canAward,
  canRevoke,
  students,
  studentId,
  setStudentId,
}: {
  role: string;
  isStaff: boolean;
  canAward: boolean;
  canRevoke: boolean;
  students: any[];
  studentId: string;
  setStudentId: (v: string) => void;
}) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [awardOpen, setAwardOpen] = useState(false);
  const [award, setAward] = useState({ studentId: "", amount: 20, reason: "" });
  const [busy, setBusy] = useState(false);
  const [awardError, setAwardError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<any | null>(null);
  const [newAch, setNewAch] = useState<any[]>([]);

  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  const filterByStudent = studentId && (isAdmin || isStaff);
  const url = `/api/xp/ledger?page=${page}&size=15${isStaff ? (filterByStudent ? `&studentId=${studentId}` : "") : ""}`;
  const { data, error, loading, reload } = useApi<any>(url);

  const items: any[] = data?.items ?? [];
  const balance = data?.balance;
  const selected = students.find((s) => String(s.id) === studentId);

  useEffect(() => {
    setPage(1);
  }, [studentId]);

  async function doAward() {
    setAwardError(null);
    if (!award.studentId) {
      setAwardError("Выберите ученика");
      return;
    }
    if (award.reason.trim().length < 3) {
      setAwardError("Укажите причину начисления (минимум 3 символа)");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post<any>("/api/xp/award", { studentId: Number(award.studentId), amount: Number(award.amount), reason: award.reason });
      toast.success(`Начислено +${award.amount} XP. Баланс ученика: ${res.balance ?? "—"} XP`);
      setNewAch(res.newAchievements ?? []);
      setAwardOpen(false);
      setAward({ studentId: award.studentId, amount: 20, reason: "" });
      reload();
    } catch (e) {
      setAwardError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function doRevoke() {
    if (!revoking) return;
    setBusy(true);
    try {
      await api.post("/api/xp/revoke", { transactionId: revoking.id });
      toast.success("Начисление отменено. В реестр добавлена компенсирующая запись — история сохранена.");
      setRevoking(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {isStaff && students.length > 0 && (
            <Field label="Ученик" className="w-full sm:w-72">
              <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                <option value="">Все ученики центра</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name}{s.grade ? ` · ${s.grade}` : ""}</option>
                ))}
              </Select>
            </Field>
          )}
          {balance !== undefined && (
            <div className="rounded-2xl border border-primary/25 bg-primary/[0.07] px-4 py-2.5">
              <p className="text-[11px] text-muted">Текущий баланс{data?.studentName || selected ? `: ${data?.studentName ?? selected?.full_name}` : ""}</p>
              <p className="font-display text-xl font-bold text-accent">{fmtNum(balance)} XP</p>
            </div>
          )}
        </div>
        {canAward && (
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setAward({ studentId: studentId || "", amount: 20, reason: "" }); setAwardError(null); setAwardOpen(true); }}>
            Начислить XP
          </Button>
        )}
      </div>

      {newAch.length > 0 && (
        <div className="mb-5 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-sm">
          <span className="font-medium">Открыты новые достижения:</span> {newAch.map((a: any) => a.name).join(", ")}
        </div>
      )}

      <Card padded={false}>
        {loading && !data ? (
          <div className="p-4"><TableSkeleton rows={8} /></div>
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : items.length === 0 ? (
          <EmptyState icon={<Star className="h-5 w-5" />} title="Записей в реестре нет" text={isStaff ? "Начислите XP вручную или дождитесь, пока ученики посетят занятия и сдадут задания." : "XP появятся после первых занятий, заданий и проектов."} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="w-full min-w-[860px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">#</th>
                    <th className="th">Дата</th>
                    {isStaff && !filterByStudent && <th className="th">Ученик</th>}
                    <th className="th">Причина</th>
                    <th className="th">Источник</th>
                    <th className="th text-right">XP</th>
                    <th className="th">Статус</th>
                    {canRevoke && <th className="th text-right">Действия</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {items.map((x) => {
                    const canCancel = canRevoke && !x.revoked_at && !x.compensates_id && x.amount > 0;
                    return (
                      <tr key={x.id} className={cn("row-hover", (x.revoked_at || x.amount < 0) && "opacity-70")}>
                        <td className="td text-xs text-muted">#{x.id}</td>
                        <td className="td whitespace-nowrap text-muted">{fmtDateTime(x.created_at)}</td>
                        {isStaff && !filterByStudent && (
                          <td className="td">
                            {x.student_id ? (
                              <Link href={`/students/${x.student_id}`} className="font-medium hover:text-accent">{x.student_name}</Link>
                            ) : (
                              <span>{x.student_name}</span>
                            )}
                          </td>
                        )}
                        <td className="td">
                          <span className="block max-w-[360px]">{x.reason}</span>
                          {x.created_by_name && <span className="text-[11px] text-muted">начислил(а): {x.created_by_name}</span>}
                        </td>
                        <td className="td text-xs text-muted">{SOURCE_RU[x.source_type] ?? x.source_type}</td>
                        <td className={cn("td text-right font-semibold", x.amount > 0 ? "text-success" : "text-danger")}>
                          {x.amount > 0 ? "+" : ""}{x.amount}
                        </td>
                        <td className="td">
                          {x.revoked_at ? <Badge tone="danger">Отменено</Badge> : x.compensates_id ? <Badge tone="warning">Компенсация</Badge> : <Badge tone="success">Активно</Badge>}
                        </td>
                        {canRevoke && (
                          <td className="td text-right">
                            {canCancel ? (
                              <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => setRevoking(x)} title="Отменить начисление" aria-label={`Отменить начисление #${x.id}`}>
                                <TrendingDown className="h-4 w-4" />
                              </button>
                            ) : (
                              <span className="text-xs text-muted">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
            </div>
          </>
        )}
        <p className="border-t border-line/10 px-4 py-3 text-[11px] leading-relaxed text-muted">
          Реестр XP — append-only: записи никогда не удаляются и не изменяются. Отмена начисления создаёт компенсирующую запись с отрицательной суммой; повторное начисление за то же событие заблокировано уникальным ключом источника.
        </p>
      </Card>

      {/* Award */}
      <Modal
        open={awardOpen}
        onClose={() => !busy && setAwardOpen(false)}
        title="Начислить XP"
        subtitle="Ручное начисление попадёт в реестр и будет пересчитано в уровне и достижениях"
        footer={<><Button variant="ghost" onClick={() => setAwardOpen(false)} disabled={busy}>Отмена</Button><Button icon={<Star className="h-4 w-4" />} onClick={() => void doAward()} loading={busy}>Начислить</Button></>}
      >
        <div className="space-y-4">
          <Field label="Ученик" required>
            <select className="input" value={award.studentId} onChange={(e) => setAward({ ...award, studentId: e.target.value })}>
              <option value="">Выберите ученика…</option>
              {students.filter((s) => s.is_active).map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}{s.grade ? ` · ${s.grade}` : ""}</option>
              ))}
            </select>
          </Field>
          <Field label="Количество XP" required hint="От 1 до 500 XP за одно начисление">
            <input className="input" type="number" min={1} max={500} value={award.amount} onChange={(e) => setAward({ ...award, amount: Number(e.target.value) })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {[10, 20, 25, 50, 100].map((n) => (
              <button key={n} type="button" className={cn("rounded-lg border px-2.5 py-1 text-xs font-medium", award.amount === n ? "border-primary/50 bg-primary/15 text-accent" : "border-line/20 text-muted hover:text-ink")} onClick={() => setAward({ ...award, amount: n })}>+{n}</button>
            ))}
          </div>
          <Field label="Причина" required hint="Например: победа в хакатоне, помощь группе, активность на занятии">
            <input className="input" value={award.reason} onChange={(e) => setAward({ ...award, reason: e.target.value })} placeholder="За что начисляется XP" maxLength={300} />
          </Field>
          {awardError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger" role="alert">{awardError}</div>}
        </div>
      </Modal>

      {/* Revoke */}
      <Modal
        open={revoking !== null}
        onClose={() => !busy && setRevoking(null)}
        title="Отменить начисление XP?"
        subtitle="История не удаляется: будет создана компенсирующая запись"
        footer={<><Button variant="ghost" onClick={() => setRevoking(null)} disabled={busy}>Оставить как есть</Button><Button variant="danger" icon={<TrendingDown className="h-4 w-4" />} onClick={() => void doRevoke()} loading={busy}>Отменить начисление</Button></>}
      >
        {revoking && (
          <div className="space-y-3 text-sm">
            <div className="rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5">
              <p className="text-xs text-muted">Транзакция #{revoking.id} · {fmtDateTime(revoking.created_at)}</p>
              <p className="mt-1 font-medium">{revoking.reason}</p>
              <p className="mt-1 text-lg font-bold text-danger">−{revoking.amount} XP</p>
            </div>
            <p className="text-muted">В реестр будет добавлена запись «Компенсация» на −{revoking.amount} XP, исходная запись получит статус «Отменено». Баланс, уровень и рейтинг пересчитаются; действие попадёт в журнал аудита.</p>
          </div>
        )}
      </Modal>
    </>
  );
}
