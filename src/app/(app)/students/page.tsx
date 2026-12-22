"use client";

import { useState } from "react";
import Link from "next/link";
import { Archive, GraduationCap, Plus, Search, Users } from "lucide-react";
import { api, errMsg, fmtNum } from "@/lib/client";
import { useApi, useDebounced } from "@/lib/hooks";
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
  LevelPill,
  Modal,
  PageHeader,
  Pagination,
  Select,
  TableSkeleton,
  cn,
} from "@/components/ui";

interface StudentRow {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_color: string | null;
  is_active: number;
  grade: string | null;
  xp: number;
  level: number;
  levelName: string;
  groups: string | null;
}

interface GroupRow {
  id: number;
  name: string;
}

const EMPTY_FORM = { fullName: "", email: "", password: "", grade: "", birthDate: "", phone: "", notes: "", groupIds: [] as number[] };

export default function StudentsPage() {
  const { me, can, role } = useMe();
  const toast = useToast();
  const { locale } = useI18n();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const q = useDebounced(query, 350);
  const [groupId, setGroupId] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [sort, setSort] = useState("name");
  const [dir, setDir] = useState("asc");
  const [archived, setArchived] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<StudentRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const url = `/api/students?page=${page}&size=20&query=${encodeURIComponent(q)}${groupId ? `&groupId=${groupId}` : ""}${gradeFilter ? `&grade=${encodeURIComponent(gradeFilter)}` : ""}&sort=${sort}&dir=${dir}${archived ? "&archived=1" : ""}`;
  const { data, error, loading, reload } = useApi<{ items: StudentRow[]; total: number; page: number; size: number }>(url);
  const groups = useApi<{ items: GroupRow[] }>("/api/groups");

  const isStaffView = role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER";
  const canManage = can("students.manage");

  async function create() {
    setFormError(null);
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 8) {
      setFormError("Заполните ФИО, email и пароль (минимум 8 символов)");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/students", {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        grade: form.grade || null,
        birthDate: form.birthDate || null,
        phone: form.phone || null,
        notes: form.notes || null,
        groupIds: form.groupIds,
      });
      toast.success("Ученик создан. Пароль передан ученику для первого входа.");
      setOpen(false);
      setForm(EMPTY_FORM);
      reload();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  function openCreateModal() {
    setFormError(null);
    setOpen(true);
  }

  async function doArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await api.del(`/api/students/${archiveTarget.id}`);
      toast.success("Ученик архивирован");
      setArchiveTarget(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setArchiving(false);
    }
  }

  function toggleGroup(id: number) {
    setForm((f) => ({ ...f, groupIds: f.groupIds.includes(id) ? f.groupIds.filter((g) => g !== id) : [...f.groupIds, id] }));
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Адамдар" : locale === "en" ? "People" : "Люди"}
        title={
          role === "PARENT"
            ? locale === "kz" ? "Менің балаларым" : locale === "en" ? "My Children" : "Мои дети"
            : role === "STUDENT"
            ? locale === "kz" ? "Менің профилім" : locale === "en" ? "My Profile" : "Мой профиль"
            : locale === "kz" ? "Оқушылар" : locale === "en" ? "Students" : "Ученики"
        }
        sub={
          role === "PARENT"
            ? "Только ученики, привязанные к вашему аккаунту родителя."
            : role === "STUDENT"
              ? "Ваша карточка ученика, группы и прогресс."
              : "Карточки учеников центра: контакты, группы, уровень и XP. Данные изолированы по центру."
        }
        actions={
          canManage ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
              Добавить ученика
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              placeholder="Поиск по ФИО или email…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              aria-label="Поиск учеников"
            />
          </div>
          {isStaffView && (
            <>
              <Select
                className="sm:w-52"
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setPage(1);
                }}
                aria-label="Фильтр по группе"
              >
                <option value="">Все группы</option>
                {(groups.data?.items ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
              <input
                className="input sm:w-36"
                placeholder="Класс…"
                value={gradeFilter}
                onChange={(e) => {
                  setGradeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Фильтр по классу"
              />
              <Select
                className="sm:w-44"
                value={`${sort}:${dir}`}
                onChange={(e) => {
                  const [s, d] = e.target.value.split(":");
                  setSort(s);
                  setDir(d);
                  setPage(1);
                }}
                aria-label="Сортировка"
              >
                <option value="name:asc">По имени (А–Я)</option>
                <option value="xp:desc">По XP (убыв.)</option>
                <option value="xp:asc">По XP (возр.)</option>
                <option value="created:desc">Сначала новые</option>
              </Select>
            </>
          )}
          {canManage && (
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[rgb(var(--c-primary))]"
                checked={archived}
                onChange={(e) => {
                  setArchived(e.target.checked);
                  setPage(1);
                }}
              />
              Показать архив
            </label>
          )}
        </div>
      </Card>

      {loading && !data ? (
        <Card>
          <TableSkeleton rows={8} />
        </Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title="Учеников не найдено"
            text={q || groupId ? "Попробуйте изменить условия поиска или сбросить фильтры." : "Добавьте первого ученика — для него автоматически создастся приватное портфолио."}
            action={
              canManage ? (
                <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                  Добавить ученика
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="grid gap-3 md:hidden">
            {data.items.map((s) => (
              <Link key={s.id} href={`/students/${s.id}`} className={cn("card card-pad block", !s.is_active && "opacity-60")}>
                <div className="flex items-center gap-3">
                  <Avatar name={s.full_name} color={s.avatar_color} size={42} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.full_name}</p>
                    <p className="truncate text-xs text-muted">{s.email}</p>
                  </div>
                  {!s.is_active && <Badge tone="muted">Архив</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LevelPill level={s.level} name={s.levelName} xp={s.xp} />
                  {s.grade && <Badge tone="secondary">{s.grade}</Badge>}
                </div>
                {s.groups && <p className="mt-2 truncate text-xs text-muted">{s.groups}</p>}
              </Link>
            ))}
          </div>

          {/* Desktop table */}
          <Card className="hidden md:block" padded={false}>
            <div className="table-wrap">
              <table className="w-full min-w-[860px]">
                <thead className="border-b border-line/10">
                  <tr>
                    <th className="th">Ученик</th>
                    <th className="th">Класс</th>
                    <th className="th">Группы</th>
                    <th className="th">Уровень и XP</th>
                    <th className="th">Статус</th>
                    <th className="th text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/8">
                  {data.items.map((s) => (
                    <tr key={s.id} className="row-hover">
                      <td className="td">
                        <Link href={`/students/${s.id}`} className="flex items-center gap-3">
                          <Avatar name={s.full_name} color={s.avatar_color} size={38} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium hover:text-accent">{s.full_name}</span>
                            <span className="block truncate text-xs text-muted">{s.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="td text-muted">{s.grade || "—"}</td>
                      <td className="td max-w-[220px] truncate text-muted">{s.groups || "—"}</td>
                      <td className="td">
                        <LevelPill level={s.level} name={s.levelName} xp={s.xp} />
                      </td>
                      <td className="td">{s.is_active ? <Badge tone="success">Активен</Badge> : <Badge tone="muted">Архив</Badge>}</td>
                      <td className="td text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/students/${s.id}`} className="btn-secondary btn-sm">
                            Профиль
                          </Link>
                          {canManage && s.is_active === 1 && (
                            <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => setArchiveTarget(s)} aria-label={`Архивировать ${s.full_name}`} title="Архивировать">
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="mt-4">
            <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Всего: {fmtNum(data.total)}
            </span>
            {role !== "PARENT" && role !== "STUDENT" && <span>Страница {data.page} из {Math.max(1, Math.ceil(data.total / data.size))}</span>}
          </div>
        </>
      )}

      <Modal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title="Новый ученик"
        subtitle="Аккаунт ученика и приватное портфолио создаются автоматически"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button onClick={() => void create()} loading={saving}>
              Создать ученика
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ФИО" required className="sm:col-span-2">
            <input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Иванов Иван Иванович" autoComplete="off" />
          </Field>
          <Field label="Email (логин)" required>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="student@example.com" autoComplete="off" />
          </Field>
          <Field label="Пароль" required hint="Минимум 8 символов. Сообщите ученику для первого входа.">
            <input className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Например, School2026!" autoComplete="new-password" />
          </Field>
          <Field label="Класс / уровень">
            <input className="input" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="8 класс" />
          </Field>
          <Field label="Дата рождения">
            <input className="input" type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
          </Field>
          <Field label="Телефон">
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+7 900 000-00-00" />
          </Field>
          <Field label="Заметки">
            <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Необязательно" />
          </Field>
          <div className="sm:col-span-2">
            <p className="label">Группы</p>
            {groups.data && groups.data.items.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {groups.data.items.map((g) => {
                  const on = form.groupIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGroup(g.id)}
                      className={cn(
                        "rounded-xl border px-3 py-1.5 text-xs font-medium transition-all",
                        on ? "border-primary/50 bg-primary/15 text-accent" : "border-line/20 text-muted hover:border-primary/30 hover:text-ink",
                      )}
                      aria-pressed={on}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted">Групп пока нет — их можно создать в разделе «Группы».</p>
            )}
          </div>
          {formError && (
            <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:col-span-2" role="alert">
              {formError}
            </div>
          )}
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => !archiving && setArchiveTarget(null)}
        onConfirm={doArchive}
        loading={archiving}
        title="Архивировать ученика?"
        confirmLabel="Архивировать"
        message={archiveTarget ? `Ученик «${archiveTarget.full_name}» будет переведён в архив. История, XP и аудит сохранятся.` : ""}
      />
    </div>
  );
}
