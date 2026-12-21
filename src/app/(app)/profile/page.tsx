"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AtSign,
  BookOpen,
  Building2,
  CalendarDays,
  ExternalLink,
  KeyRound,
  Lock,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api, errMsg, fmtDateTime, ROLE_RU } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { refreshMe, useMe } from "@/lib/me";
import { useToast } from "@/components/providers";
import { Avatar, Badge, Button, Card, ErrorState, Field, PageHeader, PageLoader, SectionTitle, StatCard } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function ProfilePage() {
  const router = useRouter();
  const { me, role, loading: meLoading } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>(meLoading ? null : "/api/profile");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      setFullName(data.fullName ?? "");
      setPhone(data.phone ?? "");
    }
  }, [data]);

  if (meLoading) return <PageLoader label="Загружаем профиль…" />;

  const dirty = data ? fullName.trim() !== data.fullName || (phone.trim() || "") !== (data.phone ?? "") : false;

  async function saveProfile() {
    if (fullName.trim().length < 2) {
      toast.error("ФИО должно быть не короче 2 символов");
      return;
    }
    setSavingProfile(true);
    try {
      await api.patch("/api/profile", { fullName: fullName.trim(), phone: phone.trim() || null });
      await refreshMe();
      router.refresh();
      toast.success("Профиль сохранён");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword() {
    setPwError(null);
    if (!currentPassword) {
      setPwError("Введите текущий пароль");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Новый пароль должен быть не короче 8 символов");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Новый пароль и подтверждение не совпадают");
      return;
    }
    if (newPassword === currentPassword) {
      setPwError("Новый пароль должен отличаться от текущего");
      return;
    }
    setSavingPassword(true);
    try {
      await api.patch("/api/profile", { currentPassword, newPassword });
      toast.success("Пароль изменён. Используйте новый пароль при следующем входе.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setPwError(errMsg(e));
    } finally {
      setSavingPassword(false);
    }
  }

  const roleLabel = ROLE_RU[role ?? ""] ?? role ?? "";

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Система"
        title="Профиль"
        sub="Личные данные, контактный телефон и пароль. Email и роль изменяет администратор центра. Все изменения профиля фиксируются в журнале аудита."
      />

      {loading && !data ? (
        <Card><PageLoader /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data ? (
        <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
          {/* Identity card */}
          <div className="space-y-5">
            <Card className="relative overflow-hidden text-center">
              <div className="pointer-events-none absolute -top-20 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
              <div className="relative">
                <div className="mx-auto w-fit">
                  <Avatar name={data.fullName} color={data.avatarColor} size={88} />
                </div>
                <h2 className="mt-3 font-display text-xl font-bold">{data.fullName}</h2>
                <p className="mt-0.5 text-sm text-muted">{data.email}</p>
                <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                  <Badge tone="primary">{roleLabel}</Badge>
                  {me?.user.isDemo && <Badge tone="warning">Демо-аккаунт</Badge>}
                </div>
                {me?.org && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
                    <Building2 className="h-3.5 w-3.5" /> {me.org.name}
                  </p>
                )}
                {role === "STUDENT" && me?.portfolioSlug && (
                  <div className="mt-4">
                    <Link href="/portfolio" className="btn-secondary btn-sm w-full justify-center">
                      <Sparkles className="h-3.5 w-3.5" /> Моё портфолио
                    </Link>
                  </div>
                )}
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <StatCard label="Дата регистрации" value={data.createdAt ? fmtDateTime(data.createdAt).split(",")[0] : "—"} hint={data.createdAt ? fmtDateTime(data.createdAt) : undefined} icon={<CalendarDays className="h-5 w-5" />} tone="primary" />
              <StatCard label="Последний вход" value={data.lastLoginAt ? fmtDateTime(data.lastLoginAt).split(",")[0] : "—"} hint={data.lastLoginAt ? fmtDateTime(data.lastLoginAt) : "текущая сессия — первая"} icon={<ShieldCheck className="h-5 w-5" />} tone="secondary" />
            </div>

            {(role === "STUDENT" || role === "TEACHER" || role === "PARENT") && (
              <Card>
                <SectionTitle title="Учебная информация" sub="Изменяется администратором центра" />
                <div className="space-y-2.5 text-sm">
                  {role === "STUDENT" && (
                    <>
                      <p className="flex items-start gap-2.5"><BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> <span><span className="text-muted">Класс / группа:</span> {data.grade || "не указан"}</span></p>
                      <p className="flex items-start gap-2.5"><Users className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> <span><span className="text-muted">Группы:</span> {data.groups || "пока не зачислен"}</span></p>
                      {data.studentId && (
                        <Link href={`/students/${data.studentId}`} className="link inline-flex items-center gap-1 text-sm">
                          Открыть мой профиль ученика <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </>
                  )}
                  {role === "TEACHER" && (
                    <p className="flex items-start gap-2.5"><BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> <span><span className="text-muted">Специализация:</span> {data.specialization || "не указана"}</span></p>
                  )}
                  {role === "PARENT" && (
                    <div>
                      <p className="flex items-center gap-2.5"><Users className="h-4 w-4 shrink-0 text-accent" /> <span className="text-muted">Привязанные дети:</span></p>
                      {Array.isArray(data.children) && data.children.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {data.children.map((c: any) => (
                            <Link key={c.id} href={`/students/${c.id}`} className="rounded-lg border border-line/20 px-2.5 py-1 text-xs hover:border-primary/40 hover:text-accent">
                              {c.fullName}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 pl-6 text-xs text-muted">Дети пока не привязаны. Обратитесь к администратору центра.</p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}
          </div>

          {/* Forms */}
          <div className="space-y-5">
            <Card>
              <SectionTitle title="Личные данные" sub="ФИО отображается в журналах, рейтингах и уведомлениях" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="ФИО" required className="sm:col-span-2">
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input className="input pl-9" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} autoComplete="name" />
                  </div>
                </Field>
                <Field label="Email (логин)" hint="Изменить email может только администратор центра">
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input className="input cursor-not-allowed pl-9 opacity-70" value={data.email} readOnly disabled />
                  </div>
                </Field>
                <Field label="Контактный телефон" hint="Необязательно. Виден только сотрудникам центра.">
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input className="input pl-9" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 999 123-45-67" maxLength={40} autoComplete="tel" />
                  </div>
                </Field>
              </div>
              <div className="mt-4 flex justify-end">
                <Button icon={<Save className="h-4 w-4" />} onClick={() => void saveProfile()} loading={savingProfile} disabled={!dirty || savingProfile}>
                  Сохранить профиль
                </Button>
              </div>
            </Card>

            <Card>
              <SectionTitle title="Смена пароля" sub="После смены пароля используйте его при следующем входе. Текущая сессия остаётся активной." />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Текущий пароль" required>
                  <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" maxLength={200} />
                </Field>
                <Field label="Новый пароль" required hint="Минимум 8 символов">
                  <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" maxLength={200} />
                </Field>
                <Field label="Повторите новый пароль" required>
                  <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" maxLength={200} />
                </Field>
              </div>
              {newPassword && (
                <div className="mt-3 space-y-1.5">
                  <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <div className={["h-full rounded-full transition-all", newPassword.length >= 12 && /[A-Z]/.test(newPassword) && /\d/.test(newPassword) ? "w-full bg-success" : newPassword.length >= 8 ? "w-2/3 bg-warning" : "w-1/3 bg-danger"].join(" ")} />
                  </div>
                  <p className="text-[11px] text-muted">
                    Надёжность: {newPassword.length >= 12 && /[A-Z]/.test(newPassword) && /\d/.test(newPassword) ? "высокая" : newPassword.length >= 8 ? "средняя — добавьте заглавные буквы и цифры" : "низкая — минимум 8 символов"}
                  </p>
                </div>
              )}
              {pwError && <div className="mt-4 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger" role="alert">{pwError}</div>}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="h-3.5 w-3.5" /> Пароль хранится только в виде bcrypt-хэша</p>
                <Button icon={<KeyRound className="h-4 w-4" />} onClick={() => void savePassword()} loading={savingPassword} disabled={!currentPassword || !newPassword || !confirmPassword || savingPassword}>
                  Изменить пароль
                </Button>
              </div>
            </Card>

            <div className="rounded-2xl border border-line/12 bg-ink/[0.025] px-4 py-3.5 text-xs leading-relaxed text-muted">
              <span className="font-medium text-ink">Безопасность аккаунта.</span> Сессия хранится в защищённой HttpOnly-cookie и действует 7 дней. Никогда не сообщайте пароль третьим лицам — сотрудники центра никогда не запрашивают пароль. Если вы подозреваете взлом, немедленно смените пароль и сообщите администратору.
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
