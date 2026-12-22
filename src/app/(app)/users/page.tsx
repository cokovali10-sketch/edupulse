"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  FileClock,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtRelative, ROLE_RU } from "@/lib/client";
import { useApi, useDebounced } from "@/lib/hooks";
import { useMe } from "@/lib/me";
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
  Pagination,
  SectionTitle,
  Select,
  StatCard,
  Switch,
  TableSkeleton,
  Tabs,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ROLE_TONE: Record<string, "primary" | "secondary" | "accent" | "success" | "warning" | "muted"> = {
  SUPER_ADMIN: "warning",
  ADMIN: "primary",
  TEACHER: "secondary",
  STUDENT: "success",
  PARENT: "accent",
};

type Tab = "users" | "audit" | "orgs";

export default function UsersPage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем пользователей…" />}>
      <UsersInner />
    </Suspense>
  );
}

function UsersInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { role, can, loading: meLoading } = useMe();
  const isSuper = role === "SUPER_ADMIN";
  const initial = (params.get("tab") as Tab | null) ?? "users";
  const [tab, setTab] = useState<Tab>(initial === "orgs" && !isSuper ? "users" : initial);

  function changeTab(t: Tab) {
    setTab(t);
    router.replace(t === "users" ? "/users" : `/users?tab=${t}`);
  }

  if (meLoading) return <PageLoader label="Загружаем пользователей…" />;
  if (!can("users.manage")) return <ErrorState message="У вас нет прав для управления пользователями" />;

  const tabs: { value: Tab; label: string }[] = [
    { value: "users", label: "Пользователи" },
    { value: "audit", label: "Журнал аудита" },
  ];
  if (isSuper) tabs.push({ value: "orgs", label: "Центры (организации)" });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Система"
        title="Пользователи и доступ"
        sub="Учётные записи сотрудников, учеников и родителей, журнал аудита действий и управление образовательными центрами. Пользователи не удаляются физически — только деактивируются, чтобы сохранить историю, XP и аудит."
      />

      <Tabs className="mb-5" value={tab} onChange={(t) => changeTab(t as Tab)} tabs={tabs} />

      {tab === "users" && <UsersTab isSuper={isSuper} />}
      {tab === "audit" && can("audit.view") && <AuditTab />}
      {tab === "audit" && !can("audit.view") && (
        <Card><EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Журнал аудита недоступен" text="Для вашей роли нет права просмотра журнала аудита." /></Card>
      )}
      {tab === "orgs" && isSuper && <OrgsTab />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Users
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_USER = {
  id: 0,
  fullName: "",
  email: "",
  password: "",
  role: "STUDENT",
  phone: "",
  branchId: "",
  grade: "",
  specialization: "",
  isActive: true,
  newPassword: "",
};

function UsersTab({ isSuper }: { isSuper: boolean }) {
  const toast = useToast();
  const { me } = useMe();
  const [query, setQuery] = useState("");
  const debounced = useDebounced(query, 350);
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<"none" | "create" | "edit">("none");
  const [form, setForm] = useState(EMPTY_USER);
  const [busy, setBusy] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState<any | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const branches = useApi<{ items: any[] }>("/api/branches");
  const qs = new URLSearchParams({ page: String(page), size: "15" });
  if (debounced.trim()) qs.set("query", debounced.trim());
  if (roleFilter) qs.set("role", roleFilter);
  const { data, error, loading, reload } = useApi<any>(`/api/users?${qs.toString()}`);

  useEffect(() => {
    setPage(1);
  }, [debounced, roleFilter]);

  function openCreate() {
    setForm(EMPTY_USER);
    setFormError(null);
    setModal("create");
  }
  function openEdit(u: any) {
    setForm({
      ...EMPTY_USER,
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      phone: u.phone ?? "",
      branchId: u.branch_id ? String(u.branch_id) : "",
      specialization: u.specialization ?? "",
      isActive: Boolean(u.is_active),
    });
    setFormError(null);
    setModal("edit");
  }

  async function save() {
    setFormError(null);
    if (form.fullName.trim().length < 2 || !form.email.trim()) {
      setFormError("Укажите ФИО и email");
      return;
    }
    if (modal === "create" && form.password.length < 8) {
      setFormError("Пароль должен быть не короче 8 символов");
      return;
    }
    if (modal === "edit" && form.newPassword && form.newPassword.length < 8) {
      setFormError("Новый пароль должен быть не короче 8 символов");
      return;
    }
    setBusy(true);
    try {
      if (modal === "create") {
        await api.post("/api/users", {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          phone: form.phone.trim() || null,
          branchId: form.branchId ? Number(form.branchId) : null,
          grade: form.role === "STUDENT" ? form.grade.trim() || null : undefined,
          specialization: form.role === "TEACHER" ? form.specialization.trim() || null : undefined,
        });
        toast.success(`Пользователь создан.${form.role === "STUDENT" ? " Портфолио создано автоматически." : ""} Пароль: ${form.password}`);
      } else {
        const body: any = {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          branchId: form.branchId ? Number(form.branchId) : null,
          isActive: form.isActive,
        };
        if (form.newPassword) body.newPassword = form.newPassword;
        if (form.role === "TEACHER") {
          body.specialization = form.specialization.trim() || null;
          if (isSuper) body.role = "TEACHER";
        }
        await api.patch(`/api/users/${form.id}`, body);
        toast.success("Пользователь обновлён" + (form.newPassword ? ". Пароль изменён — сообщите его пользователю." : ""));
      }
      setModal("none");
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(u: any) {
    if (u.is_active) {
      setConfirmDeactivate(u);
    } else {
      setBusy(true);
      try {
        await api.patch(`/api/users/${u.id}`, { isActive: true });
        toast.success("Пользователь снова активен");
        reload();
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setBusy(false);
      }
    }
  }

  async function doDeactivate() {
    if (!confirmDeactivate) return;
    setBusy(true);
    try {
      await api.del(`/api/users/${confirmDeactivate.id}`);
      toast.success("Пользователь деактивирован");
      setConfirmDeactivate(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const items: any[] = data?.items ?? [];
  const canCreateAdmin = isSuper;
  const roleOptions: { value: string; label: string }[] = [
    { value: "STUDENT", label: "Ученик" },
    { value: "PARENT", label: "Родитель" },
    { value: "TEACHER", label: "Преподаватель" },
    ...(canCreateAdmin ? [{ value: "ADMIN", label: "Администратор" }] : []),
  ];

  return (
    <>
      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 flex-1 sm:min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по имени или email…" aria-label="Поиск пользователей" />
          </div>
          <Select className="sm:w-52" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Фильтр по роли">
            <option value="">Все роли</option>
            {["ADMIN", "TEACHER", "STUDENT", "PARENT"].map((r) => (
              <option key={r} value={r}>{ROLE_RU[r] ?? r}</option>
            ))}
          </Select>
          <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={reload} disabled={loading} aria-label="Обновить список">Обновить</Button>
          <Button icon={<UserPlus className="h-4 w-4" />} onClick={openCreate}>Создать пользователя</Button>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={8} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title={debounced || roleFilter ? "Никого не найдено" : "Пользователей пока нет"}
            text={debounced || roleFilter ? "Попробуйте изменить запрос или сбросить фильтр роли." : "Создайте первого пользователя: ученика, родителя, преподавателя или администратора."}
            action={debounced || roleFilter ? <Button variant="secondary" onClick={() => { setQuery(""); setRoleFilter(""); }}>Сбросить фильтры</Button> : <Button icon={<UserPlus className="h-4 w-4" />} onClick={openCreate}>Создать пользователя</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 lg:hidden">
            {items.map((u) => (
              <Card key={u.id} className={cn("card-pad", !u.is_active && "opacity-60")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={u.full_name} color={u.avatar_color} size={40} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {u.full_name}
                        {u.id === me?.user.id ? <span className="ml-1.5 text-[11px] font-normal text-muted">(вы)</span> : null}
                      </p>
                      <p className="truncate text-xs text-muted">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button className="btn-icon h-8 w-8" onClick={() => openEdit(u)} aria-label={`Редактировать ${u.full_name}`}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {u.id !== me?.user.id && u.role !== "SUPER_ADMIN" && (
                      <button
                        className={cn("btn-icon h-8 w-8", u.is_active ? "text-muted hover:text-danger" : "text-muted hover:text-success")}
                        onClick={() => void toggleActive(u)}
                        aria-label={u.is_active ? `Деактивировать ${u.full_name}` : `Активировать ${u.full_name}`}
                      >
                        {u.is_active ? <UserX className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge tone={ROLE_TONE[u.role] ?? "muted"}>{ROLE_RU[u.role] ?? u.role}</Badge>
                  {u.is_active ? <Badge tone="success">Активен</Badge> : <Badge tone="muted">Деактивирован</Badge>}
                  {u.branch && <span className="text-xs text-muted">{u.branch}</span>}
                </div>
              </Card>
            ))}
            <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
          </div>

          <Card className="hidden lg:block" padded={false}>
            <div className="table-wrap">
              <table className="w-full min-w-[900px]">
              <thead className="border-b border-line/10">
                <tr>
                  <th className="th">Пользователь</th>
                  <th className="th">Роль</th>
                  <th className="th">Филиал</th>
                  <th className="th">Телефон</th>
                  <th className="th">Последний вход</th>
                  <th className="th">Статус</th>
                  <th className="th text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/8">
                {items.map((u) => (
                  <tr key={u.id} className={cn("row-hover", !u.is_active && "opacity-60")}>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.full_name} color={u.avatar_color} size={36} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{u.full_name}{u.id === me?.user.id ? <span className="ml-1.5 text-[11px] font-normal text-muted">(вы)</span> : null}</p>
                          <p className="truncate text-xs text-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td"><Badge tone={ROLE_TONE[u.role] ?? "muted"}>{ROLE_RU[u.role] ?? u.role}</Badge></td>
                    <td className="td text-muted">{u.branch || "—"}</td>
                    <td className="td whitespace-nowrap text-muted">{u.phone || "—"}</td>
                    <td className="td whitespace-nowrap text-xs text-muted">{u.last_login_at ? fmtRelative(u.last_login_at) : "ещё не входил"}</td>
                    <td className="td">{u.is_active ? <Badge tone="success">Активен</Badge> : <Badge tone="muted">Деактивирован</Badge>}</td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button className="btn-icon h-8 w-8" onClick={() => openEdit(u)} aria-label={`Редактировать ${u.full_name}`} title="Редактировать"><Pencil className="h-3.5 w-3.5" /></button>
                        {u.id !== me?.user.id && u.role !== "SUPER_ADMIN" && (
                          <button className={cn("btn-icon h-8 w-8", u.is_active ? "text-muted hover:text-danger" : "text-muted hover:text-success")} onClick={() => void toggleActive(u)} aria-label={u.is_active ? `Деактивировать ${u.full_name}` : `Активировать ${u.full_name}`} title={u.is_active ? "Деактивировать" : "Активировать"}>
                            {u.is_active ? <UserX className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
          </div>
        </Card>
        </>
      )}

      <Modal
        open={modal !== "none"}
        onClose={() => !busy && setModal("none")}
        title={modal === "edit" ? "Редактировать пользователя" : "Новый пользователь"}
        subtitle={modal === "edit" ? "Пароль можно сменить здесь же — пользователю нужно будет сообщить новый пароль" : "Пользователь сразу сможет войти с указанным паролем"}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal("none")} disabled={busy}>Отмена</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => void save()} loading={busy}>{modal === "edit" ? "Сохранить изменения" : "Создать пользователя"}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ФИО" required className="sm:col-span-2">
            <input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Иванов Иван Иванович" maxLength={120} />
          </Field>
          <Field label="Email (логин)" required>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="user@example.com" maxLength={200} autoComplete="off" />
          </Field>
          <Field label="Телефон">
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+7 999 123-45-67" maxLength={40} />
          </Field>
          {modal === "create" ? (
            <>
              <Field label="Роль" required>
                <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {roleOptions.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </Field>
              <Field label="Пароль" required hint="Минимум 8 символов. Сообщите пароль пользователю по защищённому каналу.">
                <input className="input font-mono" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Например, Welcome2026!" maxLength={200} autoComplete="new-password" />
              </Field>
              {form.role === "STUDENT" && (
                <Field label="Класс / возрастная группа">
                  <input className="input" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="Например, 8 класс" maxLength={40} />
                </Field>
              )}
              {form.role === "TEACHER" && (
                <Field label="Специализация">
                  <input className="input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="Python, веб-разработка" maxLength={200} />
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label="Новый пароль" hint="Оставьте пустым, чтобы не менять пароль">
                <input className="input font-mono" type="text" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} placeholder="Минимум 8 символов" maxLength={200} autoComplete="new-password" />
              </Field>
              {form.role === "TEACHER" && (
                <Field label="Специализация">
                  <input className="input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} maxLength={200} />
                </Field>
              )}
              <div className="flex items-end pb-2">
                <Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Учётная запись активна" />
              </div>
            </>
          )}
          <Field label="Филиал" className="sm:col-span-2">
            <select className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              <option value="">Без филиала</option>
              {(branches.data?.items ?? []).filter((b: any) => b.is_active).map((b: any) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </Field>
          <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
            Роль «Администратор» может создавать только суперадминистратор. Изменить роль существующего пользователя можно только между «Администратором» и «Преподавателем» (и только суперадминистратором). Ученики и родители привязаны к профилям, поэтому их роль фиксирована.
          </p>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={doDeactivate}
        loading={busy}
        title="Деактивировать пользователя?"
        confirmLabel="Деактивировать"
        message={
          confirmDeactivate
            ? `Пользователь «${confirmDeactivate.full_name}» потеряет доступ к входу в систему. История, XP и аудит сохранятся.`
            : ""
        }
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Audit
// ─────────────────────────────────────────────────────────────────────────────

const ACTION_RU: Record<string, string> = {
  "auth.login": "Вход в систему",
  "auth.login_failed": "Неудачный вход",
  "auth.logout": "Выход",
  "attendance.save": "Сохранение посещаемости",
  "attendance.correct": "Исправление отметки",
  "attendance.complete": "Завершение занятия",
  "xp.award": "Начисление XP",
  "xp.revoke": "Отмена начисления XP",
  "assignment.create": "Создание задания",
  "assignment.update": "Изменение задания",
  "assignment.delete": "Удаление задания",
  "submission.submit": "Сдача решения",
  "submission.review": "Проверка решения",
  "portfolio.project.create": "Новый проект в портфолио",
  "portfolio.project.update": "Изменение проекта",
  "portfolio.project.delete": "Удаление проекта",
  "portfolio.update": "Изменение портфолио",
  "portfolio.publish_request": "Запрос публикации портфолио",
  "portfolio.moderate": "Модерация портфолио",
  "settings.update": "Изменение настроек",
  "organization.update": "Изменение центра",
  "organization.create": "Создание центра",
  "user.create": "Создание пользователя",
  "user.update": "Изменение пользователя",
  "user.deactivate": "Деактивация пользователя",
  "user.password_reset": "Сброс пароля",
  "rbac.update": "Изменение прав роли",
  "levels.update": "Изменение уровней",
  "reports.export": "Экспорт отчёта",
  "profile.update": "Изменение профиля",
  "achievement.create": "Создание достижения",
  "achievement.update": "Изменение достижения",
  "achievement.delete": "Удаление достижения",
};

function AuditTab() {
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<any | null>(null);
  const qs = new URLSearchParams({ page: String(page), size: "25" });
  if (action) qs.set("action", action);
  if (entity) qs.set("entity", entity);
  const { data, error, loading, reload } = useApi<any>(`/api/audit?${qs.toString()}`);

  useEffect(() => {
    setPage(1);
  }, [action, entity]);

  const items: any[] = data?.items ?? [];

  return (
    <>
      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <Field label="Действие" className="w-full sm:w-72">
            <Select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">Все действия</option>
              {(data?.actions ?? []).map((a: string) => (
                <option key={a} value={a}>{ACTION_RU[a] ?? a}</option>
              ))}
            </Select>
          </Field>
          <Field label="Тип объекта" className="w-full sm:w-52">
            <Select value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="">Все объекты</option>
              {["user", "student", "group", "session", "assignment", "submission", "portfolio", "organization", "role", "branch", "achievement", "report"].map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </Select>
          </Field>
          <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={reload} disabled={loading} className="sm:ml-auto">Обновить</Button>
        </div>
      </Card>

      {loading && !data ? (
        <Card><TableSkeleton rows={10} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <Card><EmptyState icon={<FileClock className="h-5 w-5" />} title="Записей нет" text={action || entity ? "По выбранным фильтрам событий не найдено." : "Журнал аудита заполняется автоматически при действиях пользователей."} action={action || entity ? <Button variant="secondary" onClick={() => { setAction(""); setEntity(""); }}>Сбросить фильтры</Button> : undefined} /></Card>
      ) : (
        <Card padded={false}>
          <div className="table-wrap">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-line/10">
                <tr>
                  <th className="th">Когда</th>
                  <th className="th">Кто</th>
                  <th className="th">Действие</th>
                  <th className="th">Объект</th>
                  <th className="th">IP</th>
                  <th className="th text-right">Детали</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/8">
                {items.map((a) => (
                  <tr key={a.id} className="row-hover">
                    <td className="td whitespace-nowrap">
                      <p>{fmtDateTime(a.created_at)}</p>
                      <p className="text-[11px] text-muted">{fmtRelative(a.created_at)}</p>
                    </td>
                    <td className="td">{a.actor_name || "система"}</td>
                    <td className="td">
                      <span className="font-medium">{ACTION_RU[a.action] ?? a.action}</span>
                      <span className="block font-mono text-[10px] text-muted">{a.action}</span>
                    </td>
                    <td className="td text-xs text-muted">{a.entity_type || "—"}{a.entity_id ? ` #${a.entity_id}` : ""}</td>
                    <td className="td font-mono text-[11px] text-muted">{a.ip || "—"}</td>
                    <td className="td text-right">
                      {Object.keys(a.meta ?? {}).length > 0 ? (
                        <Button variant="ghost" size="sm" onClick={() => setDetail(a)}>Показать</Button>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
          </div>
        </Card>
      )}

      <Modal open={detail !== null} onClose={() => setDetail(null)} title="Детали события аудита" subtitle={detail ? `${ACTION_RU[detail.action] ?? detail.action} · ${fmtDateTime(detail.created_at)} · ${detail.actor_name || "система"}` : undefined} size="lg" footer={<Button variant="ghost" onClick={() => setDetail(null)}>Закрыть</Button>}>
        {detail && (
          <div className="space-y-3">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-muted">ID записи:</span> #{detail.id}</p>
              <p><span className="text-muted">IP:</span> <span className="font-mono text-xs">{detail.ip || "—"}</span></p>
              <p><span className="text-muted">Объект:</span> {detail.entity_type || "—"}{detail.entity_id ? ` #${detail.entity_id}` : ""}</p>
              <p><span className="text-muted">Действие:</span> <span className="font-mono text-xs">{detail.action}</span></p>
            </div>
            <div>
              <p className="label">Метаданные</p>
              <pre className="max-h-80 overflow-auto rounded-2xl border border-line/12 bg-[rgb(var(--c-bg))]/70 p-4 font-mono text-xs leading-relaxed">{JSON.stringify(detail.meta, null, 2)}</pre>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Organizations (SUPER_ADMIN)
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_ORG = { name: "", slug: "", timezone: "Europe/Moscow", adminName: "", adminEmail: "", adminPassword: "" };

function OrgsTab() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>("/api/organizations");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ORG);
  const [busy, setBusy] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState<any | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editOrg, setEditOrg] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ name: "", timezone: "Europe/Moscow" });

  const items: any[] = data?.items ?? [];

  async function create() {
    setFormError(null);
    if (form.name.trim().length < 2 || form.adminName.trim().length < 2) {
      setFormError("Укажите название центра и ФИО администратора");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.adminEmail.trim())) {
      setFormError("Укажите корректный email администратора");
      return;
    }
    if (form.adminPassword.length < 8) {
      setFormError("Пароль администратора должен быть не короче 8 символов");
      return;
    }
    if (form.slug && !/^[a-z0-9-]{2,50}$/.test(form.slug)) {
      setFormError("Slug: только латиница в нижнем регистре, цифры и дефис (2–50 символов)");
      return;
    }
    setBusy(true);
    try {
      await api.post("/api/organizations", {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        timezone: form.timezone,
        adminName: form.adminName.trim(),
        adminEmail: form.adminEmail.trim(),
        adminPassword: form.adminPassword,
      });
      toast.success("Центр создан. Администратор центра может входить со своим email и паролем.");
      setOpen(false);
      setForm(EMPTY_ORG);
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!editOrg) return;
    setBusy(true);
    try {
      await api.patch(`/api/organizations/${editOrg.id}`, { name: editForm.name.trim(), timezone: editForm.timezone });
      toast.success("Центр обновлён");
      setEditOrg(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Card><PageLoader /></Card>;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Центров на платформе" value={items.length} icon={<Building2 className="h-5 w-5" />} tone="primary" />
        <StatCard label="Пользователей всего" value={items.reduce((a, o) => a + o.users, 0)} icon={<Users className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Учеников всего" value={items.reduce((a, o) => a + o.students, 0)} icon={<UserPlus className="h-5 w-5" />} tone="accent" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">Каждый центр изолирован: пользователи, группы, ученики, XP, портфолио и аудит одного центра недоступны из другого. При создании центра создаётся его администратор и стандартные уровни.</p>
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setForm(EMPTY_ORG); setFormError(null); setOpen(true); }}>Создать центр</Button>
      </div>

      <Card padded={false}>
        <div className="table-wrap">
          <table className="w-full min-w-[860px]">
            <thead className="border-b border-line/10">
              <tr>
                <th className="th">Центр</th>
                <th className="th">Slug</th>
                <th className="th">Часовой пояс</th>
                <th className="th text-center">Пользователей</th>
                <th className="th text-center">Учеников</th>
                <th className="th text-center">Групп</th>
                <th className="th">Создан</th>
                <th className="th text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/8">
              {items.map((o) => (
                <tr key={o.id} className="row-hover">
                  <td className="td">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent"><Building2 className="h-4 w-4" /></span>
                      <div>
                        <p className="font-medium">{o.name}</p>
                        {o.is_demo ? <Badge tone="warning">Демо-данные</Badge> : null}
                      </div>
                    </div>
                  </td>
                  <td className="td font-mono text-xs text-muted">{o.slug}</td>
                  <td className="td text-muted">{o.timezone}</td>
                  <td className="td text-center">{o.users}</td>
                  <td className="td text-center">{o.students}</td>
                  <td className="td text-center">{o.groups}</td>
                  <td className="td whitespace-nowrap text-xs text-muted">{fmtDateTime(o.created_at)}</td>
                  <td className="td text-right">
                    <Button variant="secondary" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => { setEditOrg(o); setEditForm({ name: o.name, timezone: o.timezone }); }}>Изменить</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create org */}
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title="Новый образовательный центр"
        subtitle="Создаётся отдельное изолированное пространство со своим администратором"
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Отмена</Button><Button icon={<Plus className="h-4 w-4" />} onClick={() => void create()} loading={busy}>Создать центр</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название центра" required className="sm:col-span-2">
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Например, Академия кода «Вектор»" maxLength={160} />
          </Field>
          <Field label="Slug (URL-идентификатор)" hint="Латиница, цифры, дефис. Если пусто — сгенерируется из названия.">
            <input className="input font-mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="vektor-academy" maxLength={50} />
          </Field>
          <Field label="Часовой пояс" required>
            <select className="input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
              {["Europe/Kaliningrad", "Europe/Moscow", "Europe/Samara", "Asia/Yekaterinburg", "Asia/Novosibirsk", "Asia/Krasnoyarsk", "Asia/Irkutsk", "Asia/Vladivostok", "Asia/Almaty", "Asia/Tashkent", "Asia/Tbilisi", "Asia/Yerevan", "Asia/Baku", "Europe/Berlin", "Europe/London", "America/New_York", "UTC"].map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2"><SectionTitle title="Администратор центра" sub="Получит роль «Администратор» и сможет управлять центром" /></div>
          <Field label="ФИО администратора" required className="sm:col-span-2">
            <input className="input" value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} placeholder="Петрова Анна Сергеевна" maxLength={120} />
          </Field>
          <Field label="Email администратора" required>
            <input className="input" type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} placeholder="admin@vektor.ru" maxLength={200} autoComplete="off" />
          </Field>
          <Field label="Пароль администратора" required hint="Минимум 8 символов">
            <input className="input font-mono" type="text" value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} placeholder="Надёжный пароль" maxLength={200} autoComplete="new-password" />
          </Field>
          {formError && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">{formError}</div>}
        </div>
      </Modal>

      {/* Edit org */}
      <Modal
        open={editOrg !== null}
        onClose={() => !busy && setEditOrg(null)}
        title={editOrg ? `Центр: ${editOrg.name}` : "Центр"}
        footer={<><Button variant="ghost" onClick={() => setEditOrg(null)} disabled={busy}>Отмена</Button><Button onClick={() => void saveEdit()} loading={busy} disabled={!editOrg || editForm.name.trim().length < 2}>Сохранить</Button></>}
      >
        <div className="space-y-4">
          <Field label="Название центра" required>
            <input className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} maxLength={160} />
          </Field>
          <Field label="Часовой пояс" required>
            <select className="input" value={editForm.timezone} onChange={(e) => setEditForm({ ...editForm, timezone: e.target.value })}>
              {[...new Set([editForm.timezone, "Europe/Kaliningrad", "Europe/Moscow", "Europe/Samara", "Asia/Yekaterinburg", "Asia/Novosibirsk", "Asia/Krasnoyarsk", "Asia/Irkutsk", "Asia/Vladivostok", "Asia/Almaty", "Asia/Tashkent", "Asia/Tbilisi", "Asia/Yerevan", "Asia/Baku", "Europe/Berlin", "Europe/London", "America/New_York", "UTC"])].map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-muted">Slug центра изменить нельзя: он используется как стабильный идентификатор.</p>
        </div>
      </Modal>
    </>
  );
}
