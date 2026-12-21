"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { api, errMsg, fmtNum } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  PageLoader,
  SectionTitle,
  Select,
  StatCard,
  Switch,
  Tabs,
  cn,
} from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const TIMEZONES = [
  "UTC",
  "Europe/Kaliningrad",
  "Europe/Moscow",
  "Europe/Samara",
  "Asia/Yekaterinburg",
  "Asia/Omsk",
  "Asia/Novosibirsk",
  "Asia/Krasnoyarsk",
  "Asia/Irkutsk",
  "Asia/Yakutsk",
  "Asia/Vladivostok",
  "Asia/Magadan",
  "Asia/Kamchatka",
  "Europe/Minsk",
  "Europe/Kyiv",
  "Asia/Almaty",
  "Asia/Tashkent",
  "Asia/Bishkek",
  "Asia/Tbilisi",
  "Asia/Yerevan",
  "Asia/Baku",
  "Europe/Berlin",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Dubai",
];

type TabKey = "center" | "gamification" | "notifications" | "telegram" | "ai" | "branches" | "rbac";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoader label="Загружаем настройки…" />}>
      <SettingsInner />
    </Suspense>
  );
}

function SettingsInner() {
  const { locale } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const { role, can, loading: meLoading } = useMe();
  const canManage = can("settings.manage") && (role === "ADMIN" || role === "SUPER_ADMIN");
  const isAdminRole = role === "ADMIN" || role === "SUPER_ADMIN";

  const { data, error, loading, reload } = useApi<any>(meLoading ? null : "/api/settings");
  const rbac = useApi<any>(meLoading || !canManage || !isAdminRole ? null : "/api/rbac");
  const branches = useApi<any>(meLoading || !canManage ? null : "/api/branches");

  const initialTab = (params.get("tab") as TabKey | null) ?? "center";
  const [tab, setTab] = useState<TabKey>(initialTab);

  function changeTab(t: TabKey) {
    setTab(t);
    router.replace(t === "center" ? "/settings" : `/settings?tab=${t}`);
  }

  if (meLoading) return <PageLoader label="Загружаем настройки…" />;

  const tabs: { value: TabKey; label: string }[] = [
    { value: "center", label: "Центр" },
    { value: "gamification", label: "Геймификация" },
    { value: "notifications", label: "Уведомления" },
    { value: "telegram", label: "Telegram" },
    { value: "ai", label: "AI-помощник" },
  ];
  if (canManage) tabs.push({ value: "branches", label: "Филиалы" });
  if (isAdminRole) tabs.push({ value: "rbac", label: "Роли и права" });

  const allowed = tabs.some((t) => t.value === tab) ? tab : "center";

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Жүйе" : locale === "en" ? "System" : "Система"}
        title={locale === "kz" ? "Орталық баптаулары" : locale === "en" ? "Center Settings" : "Настройки центра"}
        sub={canManage ? "Управление центром: реквизиты, геймификация и уровни, уведомления, Telegram, AI-помощник, филиалы и матрица прав ролей. Каждое изменение фиксируется в журнале аудита." : "Просмотр настроек центра. Изменять параметры могут администраторы с правом «Управление настройками центра»."}
        actions={<Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={() => { reload(); rbac.reload(); branches.reload(); }} disabled={loading}>Обновить</Button>}
      />

      {!canManage && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-secondary/25 bg-secondary/[0.07] px-4 py-3 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-secondary" /> Режим просмотра: редактирование доступно администраторам центра.
        </div>
      )}

      <Tabs className="mb-5" value={allowed} onChange={(t) => changeTab(t as TabKey)} tabs={tabs} />

      {loading && !data ? (
        <Card><PageLoader /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data ? (
        <>
          {allowed === "center" && <CenterTab data={data} canManage={canManage} onSaved={reload} />}
          {allowed === "gamification" && <GamificationTab data={data} canManage={canManage} onSaved={reload} />}
          {allowed === "notifications" && <NotificationsTab data={data} canManage={canManage} onSaved={reload} />}
          {allowed === "telegram" && <TelegramTab data={data} canManage={canManage} onSaved={reload} />}
          {allowed === "ai" && <AiTab data={data} canManage={canManage} onSaved={reload} />}
          {allowed === "branches" && canManage && <BranchesTab branches={branches} />}
          {allowed === "rbac" && isAdminRole && <RbacTab rbac={rbac} roleLabels={data.roleLabels ?? {}} permissionsMeta={data.permissions ?? []} canEdit={role === "SUPER_ADMIN"} />}
        </>
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Center
// ─────────────────────────────────────────────────────────────────────────────

function CenterTab({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const org = data.org;
  const [name, setName] = useState(org.name);
  const [timezone, setTimezone] = useState(org.timezone);
  const [about, setAbout] = useState(data.settings.center.about ?? "");
  const [rules, setRules] = useState(data.settings.center.rules ?? "");
  const [busy, setBusy] = useState<"org" | "content" | null>(null);

  useEffect(() => {
    setName(org.name);
    setTimezone(org.timezone);
    setAbout(data.settings.center.about ?? "");
    setRules(data.settings.center.rules ?? "");
  }, [org.name, org.timezone, data.settings.center.about, data.settings.center.rules]);

  const tzs = useMemo(() => (TIMEZONES.includes(org.timezone) ? TIMEZONES : [org.timezone, ...TIMEZONES]), [org.timezone]);
  const orgDirty = name.trim() !== org.name || timezone !== org.timezone;

  async function saveOrg() {
    if (name.trim().length < 2) {
      toast.error("Название центра должно быть не короче 2 символов");
      return;
    }
    setBusy("org");
    try {
      await api.put("/api/settings", { name: name.trim(), timezone });
      toast.success("Реквизиты центра сохранены");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function saveContent() {
    setBusy("content");
    try {
      await api.patch("/api/settings", { center: { about, rules } });
      toast.success("Описание и правила центра сохранены");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <Card>
          <SectionTitle title="Реквизиты центра" sub="Название отображается в интерфейсе, письмах и отчётах. Часовой пояс используется для расписания, отчётов и границ дня." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Название центра" required>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage || busy !== null} maxLength={160} />
            </Field>
            <Field label="Часовой пояс" required hint="IANA-идентификатор, например Europe/Moscow">
              <select className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)} disabled={!canManage || busy !== null}>
                {tzs.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </Field>
          </div>
          {canManage && (
            <div className="mt-4 flex justify-end">
              <Button icon={<Save className="h-4 w-4" />} onClick={() => void saveOrg()} loading={busy === "org"} disabled={!orgDirty || busy !== null}>
                Сохранить реквизиты
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle title="О центре и правила" sub="Эти тексты видят ученики, родители и AI-помощник (инструмент «Правила центра»)." />
          <div className="space-y-4">
            <Field label="О центре" hint="Короткое описание: направления, аудитория, особенности">
              <textarea className="input min-h-[90px]" value={about} onChange={(e) => setAbout(e.target.value)} disabled={!canManage || busy !== null} maxLength={5000} />
            </Field>
            <Field label="Правила центра" hint="Каждый пункт с новой строки. Используются в ответах AI-помощника и на публичных страницах.">
              <textarea className="input min-h-[220px] font-mono text-[13px] leading-relaxed" value={rules} onChange={(e) => setRules(e.target.value)} disabled={!canManage || busy !== null} maxLength={20000} />
            </Field>
          </div>
          {canManage && (
            <div className="mt-4 flex justify-end">
              <Button icon={<Save className="h-4 w-4" />} onClick={() => void saveContent()} loading={busy === "content"} disabled={busy !== null || (about === (data.settings.center.about ?? "") && rules === (data.settings.center.rules ?? ""))}>
                Сохранить текст
              </Button>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <StatCard label="Пользователей активно" value={fmtNum(data.stats?.users ?? 0)} hint={`филиалов: ${data.stats?.branches ?? data.branches.length}`} icon={<Users className="h-5 w-5" />} tone="primary" />
        <StatCard label="Часовой пояс" value={org.timezone} hint="границы дня в отчётах и расписании" icon={<Clock className="h-5 w-5" />} tone="secondary" />
        <StatCard label="Slug центра" value={org.slug} hint="используется во внутренних ссылках" icon={<Building2 className="h-5 w-5" />} tone="accent" />
        {org.is_demo ? (
          <div className="rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-xs leading-relaxed text-muted">
            <span className="font-medium text-ink">Демо-центр.</span> Данные помечены <code className="kbd">is_demo=1</code> и отделены от реальных: их можно безопасно удалить или пересоздать командой <code className="kbd">npm run db:setup</code>.
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Gamification
// ─────────────────────────────────────────────────────────────────────────────

function GamificationTab({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const g = data.settings.gamification;
  const [form, setForm] = useState<any>({
    leaderboardEnabled: g.leaderboardEnabled,
    publicLeaderboard: g.publicLeaderboard,
    leaderboardSize: g.leaderboardSize,
    attendanceXp: { ...g.attendanceXp },
    assignmentXp: g.assignmentXp,
    moduleXp: g.moduleXp,
    projectXp: g.projectXp,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({
      leaderboardEnabled: g.leaderboardEnabled,
      publicLeaderboard: g.publicLeaderboard,
      leaderboardSize: g.leaderboardSize,
      attendanceXp: { ...g.attendanceXp },
      assignmentXp: g.assignmentXp,
      moduleXp: g.moduleXp,
      projectXp: g.projectXp,
    });
  }, [g.leaderboardEnabled, g.publicLeaderboard, g.leaderboardSize, g.attendanceXp?.PRESENT, g.attendanceXp?.LATE, g.attendanceXp?.ABSENT, g.attendanceXp?.EXCUSED, g.assignmentXp, g.moduleXp, g.projectXp]);

  async function save() {
    setBusy(true);
    try {
      await api.patch("/api/settings", {
        gamification: {
          leaderboardEnabled: form.leaderboardEnabled,
          publicLeaderboard: form.publicLeaderboard,
          leaderboardSize: Math.max(3, Math.min(100, Number(form.leaderboardSize) || 10)),
          attendanceXp: {
            PRESENT: Number(form.attendanceXp.PRESENT) || 0,
            LATE: Number(form.attendanceXp.LATE) || 0,
            ABSENT: Number(form.attendanceXp.ABSENT) || 0,
            EXCUSED: Number(form.attendanceXp.EXCUSED) || 0,
          },
          assignmentXp: Number(form.assignmentXp) || 0,
          moduleXp: Number(form.moduleXp) || 0,
          projectXp: Number(form.projectXp) || 0,
        },
      });
      toast.success("Настройки геймификации сохранены");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle title="Правила начисления XP" sub="Сколько XP получает ученик за каждое событие. Начисления идут только через append-only реестр; изменение правил влияет на будущие события." />
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold"><Trophy className="h-4 w-4 text-warning" /> Рейтинг</p>
            <div className="space-y-3 rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
              <Switch checked={form.leaderboardEnabled} onChange={(v) => canManage && setForm({ ...form, leaderboardEnabled: v })} label="Рейтинг включён" />
              <Switch checked={form.publicLeaderboard} onChange={(v) => canManage && setForm({ ...form, publicLeaderboard: v })} label="Показывать рейтинг всего центра ученикам и родителям" />
              <Field label="Размер топа (3–100)" hint="Рейтинг показывает только лучших учеников">
                <input className="input" type="number" min={3} max={100} value={form.leaderboardSize} disabled={!canManage} onChange={(e) => setForm({ ...form, leaderboardSize: Number(e.target.value) })} />
              </Field>
            </div>
          </div>
          <div>
            <p className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-accent" /> Посещаемость</p>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
              {([
                ["PRESENT", "Присутствовал", "text-success"],
                ["LATE", "Опоздал", "text-warning"],
                ["ABSENT", "Пропустил", "text-danger"],
                ["EXCUSED", "Уважительная причина", "text-secondary"],
              ] as const).map(([k, label, color]) => (
                <Field key={k} label={label}>
                  <input
                    className={cn("input font-semibold", color)}
                    type="number"
                    min={0}
                    max={100}
                    value={form.attendanceXp[k]}
                    disabled={!canManage}
                    onChange={(e) => setForm({ ...form, attendanceXp: { ...form.attendanceXp, [k]: Number(e.target.value) } })}
                  />
                </Field>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-5">
          <p className="mb-2.5 text-sm font-semibold">Задания, модули и проекты</p>
          <div className="grid gap-3 rounded-2xl border border-line/12 bg-ink/[0.02] p-4 sm:grid-cols-3">
            <Field label="Задание (по умолчанию)" hint="0–500 XP, можно изменить в каждом задании">
              <input className="input" type="number" min={0} max={500} value={form.assignmentXp} disabled={!canManage} onChange={(e) => setForm({ ...form, assignmentXp: Number(e.target.value) })} />
            </Field>
            <Field label="Пройденный модуль курса" hint="начисляется один раз за модуль">
              <input className="input" type="number" min={0} max={500} value={form.moduleXp} disabled={!canManage} onChange={(e) => setForm({ ...form, moduleXp: Number(e.target.value) })} />
            </Field>
            <Field label="Проект в портфолио" hint="начисляется один раз за проект">
              <input className="input" type="number" min={0} max={500} value={form.projectXp} disabled={!canManage} onChange={(e) => setForm({ ...form, projectXp: Number(e.target.value) })} />
            </Field>
          </div>
        </div>
        {canManage && (
          <div className="mt-4 flex justify-end">
            <Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={busy}>Сохранить геймификацию</Button>
          </div>
        )}
      </Card>

      <LevelsCard data={data} canManage={canManage} onSaved={onSaved} />
    </div>
  );
}

function LevelsCard({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const formula = data.settings.gamification.levelFormula ?? { base: 100, step: 50, growth: 1.25 };
  const [levels, setLevels] = useState<{ level: number; name: string; xpRequired: number }[]>([]);
  const [f, setF] = useState({ base: formula.base ?? 100, step: formula.step ?? 50, growth: formula.growth ?? 1.25 });
  const [busy, setBusy] = useState<"save" | "formula" | null>(null);

  useEffect(() => {
    setLevels((data.levels ?? []).map((l: any) => ({ level: l.level, name: l.name, xpRequired: l.xp_required })));
    setF({ base: formula.base ?? 100, step: formula.step ?? 50, growth: formula.growth ?? 1.25 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.levels, formula.base, formula.step, formula.growth]);

  function update(idx: number, patch: Partial<{ name: string; xpRequired: number }>) {
    setLevels((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }
  function addLevel() {
    setLevels((ls) => {
      const last = ls[ls.length - 1];
      return [...ls, { level: ls.length + 1, name: `Уровень ${ls.length + 1}`, xpRequired: (last?.xpRequired ?? 0) + 250 }];
    });
  }
  function removeLevel(idx: number) {
    setLevels((ls) => ls.filter((_, i) => i !== idx).map((l, i) => ({ ...l, level: i + 1 })));
  }

  async function saveLevels() {
    const clean = levels.map((l, i) => ({ level: i + 1, name: l.name.trim(), xpRequired: Math.max(0, Math.trunc(Number(l.xpRequired) || 0)) }));
    if (clean.length === 0) {
      toast.error("Должен остаться хотя бы один уровень");
      return;
    }
    if (clean[0].xpRequired !== 0) {
      toast.error("Порог первого уровня должен быть равен 0 XP");
      return;
    }
    for (let i = 0; i < clean.length; i++) {
      if (!clean[i].name) {
        toast.error(`Укажите название уровня ${i + 1}`);
        return;
      }
      if (i > 0 && clean[i].xpRequired <= clean[i - 1].xpRequired) {
        toast.error(`Порог уровня ${i + 1} должен быть больше порога уровня ${i}`);
        return;
      }
    }
    setBusy("save");
    try {
      await api.put("/api/levels", { levels: clean });
      toast.success("Уровни сохранены. Уровни всех учеников пересчитаны автоматически.");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function applyFormula() {
    const body = { base: Math.max(0, Math.trunc(Number(f.base) || 0)), step: Math.max(1, Math.trunc(Number(f.step) || 50)), growth: Math.max(1, Math.min(3, Number(f.growth) || 1)) };
    setBusy("formula");
    try {
      await api.put("/api/levels", { formula: body });
      toast.success("Пороги уровней пересчитаны по формуле. Названия уровней сохранены.");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  const preview = useMemo(() => {
    const out: number[] = [0];
    let cur = 0;
    let delta = Math.max(1, Number(f.step) || 50);
    const growth = Math.max(1, Number(f.growth) || 1);
    for (let i = 2; i <= Math.max(2, levels.length); i++) {
      cur += delta;
      out.push(Math.round(cur));
      delta = delta * growth;
    }
    return out;
  }, [f, levels.length]);

  return (
    <Card>
      <SectionTitle title="Уровни и XP" sub="Пороги XP для каждого уровня. Уровень 1 всегда начинается с 0 XP, пороги строго возрастают. Изменение сразу пересчитывает уровни всех учеников." />

      <div className="mb-5 rounded-2xl border border-secondary/20 bg-secondary/[0.04] p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold"><Layers className="h-4 w-4 text-secondary" /> Пересчёт по формуле</p>
        <p className="mt-0.5 text-xs text-muted">Порог следующего уровня = предыдущий + шаг, шаг умножается на коэффициент роста. Названия уровней сохраняются.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Шаг (XP)">
            <input className="input" type="number" min={1} value={f.step} disabled={!canManage} onChange={(e) => setF({ ...f, step: Number(e.target.value) })} />
          </Field>
          <Field label="Коэффициент роста (1–3)">
            <input className="input" type="number" min={1} max={3} step={0.05} value={f.growth} disabled={!canManage} onChange={(e) => setF({ ...f, growth: Number(e.target.value) })} />
          </Field>
          {canManage && (
            <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={() => void applyFormula()} loading={busy === "formula"} disabled={busy !== null}>
              Применить формулу
            </Button>
          )}
        </div>
        <p className="mt-2.5 text-[11px] text-muted">
          Предпросмотр порогов: {preview.slice(0, 10).map((v, i) => `${i + 1} ур. — ${fmtNum(v)}`).join(" · ")}
          {preview.length > 10 ? " · …" : ""}
        </p>
      </div>

      <div className="space-y-2">
        {levels.map((l, i) => (
          <div key={i} className="grid grid-cols-[36px_1fr_110px_36px] items-center gap-2 sm:grid-cols-[44px_1fr_140px_40px] sm:gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 font-display text-sm font-bold text-accent">{i + 1}</span>
            <input className="input" value={l.name} disabled={!canManage} maxLength={60} onChange={(e) => update(i, { name: e.target.value })} placeholder={`Название уровня ${i + 1}`} aria-label={`Название уровня ${i + 1}`} />
            <div className="relative">
              <input className="input pr-8" type="number" min={i === 0 ? 0 : 1} value={l.xpRequired} disabled={!canManage || i === 0} onChange={(e) => update(i, { xpRequired: Number(e.target.value) })} aria-label={`Порог XP уровня ${i + 1}`} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-muted">XP</span>
            </div>
            <button type="button" className="btn-icon h-9 w-9 text-muted hover:text-danger disabled:opacity-30" disabled={!canManage || levels.length <= 1 || i === 0} onClick={() => removeLevel(i)} aria-label={`Удалить уровень ${i + 1}`} title={i === 0 ? "Первый уровень удалить нельзя" : "Удалить уровень"}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {canManage && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={addLevel} disabled={levels.length >= 50 || busy !== null}>Добавить уровень</Button>
          <Button icon={<Save className="h-4 w-4" />} onClick={() => void saveLevels()} loading={busy === "save"} disabled={busy !== null}>Сохранить уровни</Button>
        </div>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Notifications
// ─────────────────────────────────────────────────────────────────────────────

function NotificationsTab({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const n = data.settings.notifications;
  const [form, setForm] = useState({ ...n });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({ ...n });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.absenceAlerts, n.achievementAlerts, n.scheduleChanges, n.assignmentAlerts, n.frequency]);

  async function save() {
    setBusy(true);
    try {
      await api.patch("/api/settings", { notifications: form });
      toast.success("Настройки уведомлений сохранены");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionTitle title="Уведомления на сайте" sub="Какие события создают уведомления для учеников, родителей и преподавателей. Уведомления всегда доступны в колокольчике в верхней панели." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
          <Switch checked={form.absenceAlerts} onChange={(v) => canManage && setForm({ ...form, absenceAlerts: v })} label="Уведомлять родителей об отсутствии на занятии" />
          <p className="-mt-2 pl-[52px] text-xs text-muted">Родитель получает уведомление сразу после сохранения отметки «Отсутствовал».</p>
          <Switch checked={form.achievementAlerts} onChange={(v) => canManage && setForm({ ...form, achievementAlerts: v })} label="Уведомлять о новых достижениях и наградах" />
          <Switch checked={form.scheduleChanges} onChange={(v) => canManage && setForm({ ...form, scheduleChanges: v })} label="Уведомлять об изменениях расписания" />
          <Switch checked={form.assignmentAlerts} onChange={(v) => canManage && setForm({ ...form, assignmentAlerts: v })} label="Уведомлять о новых заданиях и результатах проверки" />
        </div>
        <div className="rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
          <Field label="Частота доставки" hint="Мгновенно — каждое событие отдельным уведомлением. Дайджест объединяет события (используется внешними каналами доставки).">
            <Select value={form.frequency} disabled={!canManage} onChange={(e) => setForm({ ...form, frequency: e.target.value })}>
              <option value="instant">Мгновенно</option>
              <option value="daily">Ежедневный дайджест</option>
              <option value="weekly">Еженедельный дайджест</option>
            </Select>
          </Field>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-ink/[0.04] px-3.5 py-3 text-xs leading-relaxed text-muted">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            Уведомления о посещаемости и заданиях адресованы ученику и его родителям. Преподаватель получает уведомления о сданных работах. Никакие уведомления не выходят за пределы вашего центра.
          </div>
        </div>
      </div>
      {canManage && (
        <div className="mt-4 flex justify-end">
          <Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={busy}>Сохранить уведомления</Button>
        </div>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Telegram
// ─────────────────────────────────────────────────────────────────────────────

function TelegramTab({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const t = data.settings.telegram;
  const [form, setForm] = useState({ ...t });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({ ...t });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.enabled, t.notifyAbsences, t.notifyAchievements, t.notifySchedule, t.notifyAssignments]);

  async function save() {
    setBusy(true);
    try {
      await api.patch("/api/settings", { telegram: form });
      toast.success("Настройки Telegram сохранены");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card>
        <SectionTitle title="Дублирование уведомлений в Telegram" sub="Работает для пользователей, привязавших Telegram в разделе «Telegram». Без токена бота уведомления остаются в очереди и не теряются." />
        <div className="space-y-4 rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
          <Switch checked={form.enabled} onChange={(v) => canManage && setForm({ ...form, enabled: v })} label="Telegram-канал включён" />
          <div className="h-px bg-line/10" />
          <Switch checked={form.notifyAbsences} onChange={(v) => canManage && setForm({ ...form, notifyAbsences: v })} label="Отправлять уведомления об отсутствии на занятии" />
          <Switch checked={form.notifyAchievements} onChange={(v) => canManage && setForm({ ...form, notifyAchievements: v })} label="Отправлять уведомления о достижениях" />
          <Switch checked={form.notifySchedule} onChange={(v) => canManage && setForm({ ...form, notifySchedule: v })} label="Отправлять уведомления об изменениях расписания" />
          <Switch checked={form.notifyAssignments} onChange={(v) => canManage && setForm({ ...form, notifyAssignments: v })} label="Отправлять уведомления о заданиях" />
        </div>
        {canManage && (
          <div className="mt-4 flex justify-end">
            <Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={busy}>Сохранить Telegram</Button>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        <div className="card card-pad">
          <p className="flex items-center gap-2 text-sm font-semibold"><Send className="h-4 w-4 text-secondary" /> Переменные окружения</p>
          <div className="mt-3 space-y-2 font-mono text-[11px] leading-relaxed">
            <p><span className="text-accent">TELEGRAM_BOT_TOKEN</span> — токен бота от @BotFather</p>
            <p><span className="text-accent">TELEGRAM_POLLING</span> — true для long-polling</p>
            <p><span className="text-accent">TELEGRAM_WEBHOOK_SECRET</span> — секрет вебхука</p>
            <p><span className="text-accent">CRON_SECRET</span> — доступ к обработке очереди по cron</p>
          </div>
        </div>
        <div className="rounded-2xl border border-line/12 bg-ink/[0.03] px-4 py-3 text-xs leading-relaxed text-muted">
          Очередь обрабатывается воркером <code className="kbd">npm run telegram</code> или эндпоинтом <code className="kbd">POST /api/telegram/process</code> (заголовок <code className="kbd">x-cron-secret</code>). Каждое уведомление захватывается атомарно, поэтому дубли исключены.
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AI
// ─────────────────────────────────────────────────────────────────────────────

function AiTab({ data, canManage, onSaved }: { data: any; canManage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const { locale } = useI18n();
  const status = useApi<any>("/api/ai/status");
  const a = data.settings.ai;
  const [form, setForm] = useState({ enabled: a.enabled, note: a.note ?? "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({ enabled: a.enabled, note: a.note ?? "" });
  }, [a.enabled, a.note]);

  async function save() {
    setBusy(true);
    try {
      await api.patch("/api/settings", { ai: form });
      toast.success("Настройки AI-помощника сохранены");
      onSaved();
      status.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Card>
        <SectionTitle title="AI-помощник" sub="Помощник отвечает на вопросы об обучении через девять инструментов чтения данных с серверной проверкой прав. Произвольный SQL и доступ к чужим данным невозможны." />
        <div className="space-y-4">
          <div className="rounded-2xl border border-line/12 bg-ink/[0.02] p-4">
            <Switch checked={form.enabled} onChange={(v) => canManage && setForm({ ...form, enabled: v })} label="AI-помощник включён" />
            <p className="mt-1 pl-[52px] text-xs text-muted">Если выключить, раздел «AI-помощник» перестанет отвечать на запросы. История диалогов сохранится.</p>
          </div>
          <Field label="Примечание для пользователей" hint="Отображается в шапке раздела «AI-помощник». Например: «Отвечает по данным центра; при вопросах об оплате обратитесь к администратору».">
            <textarea className="input min-h-[90px]" value={form.note} disabled={!canManage} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>
        </div>
        {canManage && (
          <div className="mt-4 flex justify-end">
            <Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={busy}>Сохранить AI-настройки</Button>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        <div className="card card-pad">
          <p className="flex items-center gap-2 text-sm font-semibold"><Bot className="h-4 w-4 text-accent" /> Текущий провайдер</p>
          {status.data ? (
            <div className="mt-3 space-y-2 text-xs">
              <p className="flex items-center justify-between"><span className="text-muted">Провайдер</span><span className="font-mono">{status.data.provider}</span></p>
              <p className="flex items-center justify-between"><span className="text-muted">Модель</span><span className="font-mono">{status.data.model}</span></p>
              <p className="flex items-center justify-between"><span className="text-muted">Внешняя LLM</span>{status.data.external ? <Badge tone="success">Да</Badge> : <Badge tone="secondary">Встроенный режим</Badge>}</p>
              <p className="flex items-center justify-between"><span className="text-muted">Статус</span>{status.data.enabled ? <Badge tone="success">Включён</Badge> : <Badge tone="warning">Выключен</Badge>}</p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">Загрузка…</p>
          )}
        </div>
        <div className="card card-pad">
          <p className="text-sm font-semibold">Переменные окружения</p>
          <div className="mt-3 space-y-2 font-mono text-[11px] leading-relaxed">
            <p><span className="text-accent">AI_PROVIDER</span> — openai · openrouter · ollama</p>
            <p><span className="text-accent">AI_BASE_URL</span> — базовый URL OpenAI-совместимого API</p>
            <p><span className="text-accent">AI_API_KEY</span> — ключ (хранится только на сервере)</p>
            <p><span className="text-accent">AI_MODEL</span> — идентификатор модели</p>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">Без ключа работает встроенный помощник на правилах: он использует те же инструменты и данные, что и LLM. При ошибке внешней модели запрос автоматически переключается на встроенный режим.</p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Branches
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_BRANCH = { id: 0, name: "", address: "", timezone: "", isActive: true };

function BranchesTab({ branches }: { branches: any }) {
  const toast = useToast();
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_BRANCH);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items: any[] = branches.data?.items ?? [];

  function openCreate() {
    setForm(EMPTY_BRANCH);
    setError(null);
    setOpen(true);
  }
  function openEdit(b: any) {
    setForm({ id: b.id, name: b.name, address: b.address ?? "", timezone: b.timezone ?? "", isActive: Boolean(b.is_active) });
    setError(null);
    setOpen(true);
  }

  async function save() {
    setError(null);
    if (form.name.trim().length < 2) {
      setError("Укажите название филиала");
      return;
    }
    setBusy(true);
    try {
      if (form.id) {
        await api.patch(`/api/branches/${form.id}`, { name: form.name.trim(), address: form.address.trim() || null, timezone: form.timezone.trim() || null, isActive: form.isActive });
        toast.success("Филиал обновлён");
      } else {
        await api.post("/api/branches", { name: form.name.trim(), address: form.address.trim() || null, timezone: form.timezone.trim() || null });
        toast.success("Филиал создан");
      }
      setOpen(false);
      branches.reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(b: any) {
    if (!confirm(`Удалить филиал «${b.name}»? Удаление возможно, только если к филиалу не привязаны группы и пользователи.`)) return;
    try {
      await api.del(`/api/branches/${b.id}`);
      toast.success("Филиал удалён");
      branches.reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function toggle(b: any) {
    try {
      await api.patch(`/api/branches/${b.id}`, { isActive: !b.is_active });
      toast.success(b.is_active ? "Филиал отключён" : "Филиал включён");
      branches.reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">Филиалы центра: площадки, к которым привязываются группы и пользователи. Часовой пояс филиала (если указан) используется для расписания его групп.</p>
        <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Добавить филиал</Button>
      </div>

      {branches.loading && !branches.data ? (
        <Card><PageLoader /></Card>
      ) : branches.error && !branches.data ? (
        <ErrorState message={branches.error} onRetry={branches.reload} />
      ) : items.length === 0 ? (
        <Card><EmptyState icon={<Building2 className="h-5 w-5" />} title="Филиалов пока нет" text="Добавьте первый филиал, чтобы привязывать к нему группы и сотрудников." action={<Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>Добавить филиал</Button>} /></Card>
      ) : (
        <Card padded={false}>
          <div className="table-wrap">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-line/10">
                <tr>
                  <th className="th">Филиал</th>
                  <th className="th">Адрес</th>
                  <th className="th">Часовой пояс</th>
                  <th className="th text-center">Групп</th>
                  <th className="th text-center">Учеников</th>
                  <th className="th">Активен</th>
                  <th className="th text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/8">
                {items.map((b) => (
                  <tr key={b.id} className={cn("row-hover", !b.is_active && "opacity-60")}>
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent"><Building2 className="h-4 w-4" /></span>
                        <span className="font-medium">{b.name}</span>
                      </div>
                    </td>
                    <td className="td max-w-[280px] truncate text-muted">{b.address || "—"}</td>
                    <td className="td text-muted">{b.timezone || "как у центра"}</td>
                    <td className="td text-center">{b.groups}</td>
                    <td className="td text-center">{b.students}</td>
                    <td className="td"><Switch checked={Boolean(b.is_active)} onChange={() => void toggle(b)} label={`Активность филиала ${b.name}`} /></td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button className="btn-icon h-8 w-8" onClick={() => openEdit(b)} aria-label={`Редактировать ${b.name}`} title="Редактировать"><Pencil className="h-3.5 w-3.5" /></button>
                        <button className="btn-icon h-8 w-8 text-muted hover:text-danger" onClick={() => void remove(b)} aria-label={`Удалить ${b.name}`} title="Удалить"><Trash2 className="h-3.5 w-3.5" /></button>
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
        title={form.id ? "Редактировать филиал" : "Новый филиал"}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Отмена</Button><Button icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={busy}>{form.id ? "Сохранить" : "Создать"}</Button></>}
      >
        <div className="space-y-4">
          <Field label="Название" required>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Например, Филиал на Ленина" maxLength={120} />
          </Field>
          <Field label="Адрес">
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input className="input pl-9" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Город, улица, дом" maxLength={300} />
            </div>
          </Field>
          <Field label="Часовой пояс" hint="Необязательно. Оставьте пустым, чтобы использовать часовой пояс центра.">
            <select className="input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
              <option value="">Как у центра</option>
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </Field>
          {form.id ? (
            <Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Филиал активен" />
          ) : null}
          {error && <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger" role="alert">{error}</div>}
        </div>
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RBAC matrix
// ─────────────────────────────────────────────────────────────────────────────

const ADMIN_LOCKED = ["users.manage", "settings.manage", "rbac.manage"];

function RbacTab({ rbac, roleLabels, permissionsMeta, canEdit }: { rbac: any; roleLabels: Record<string, string>; permissionsMeta: { code: string; label: string; group: string }[]; canEdit: boolean }) {
  const toast = useToast();
  const { locale } = useI18n();
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [busyRole, setBusyRole] = useState<string | null>(null);

  useEffect(() => {
    if (rbac.data?.matrix) setDraft(JSON.parse(JSON.stringify(rbac.data.matrix)));
  }, [rbac.data]);

  if (rbac.loading && !rbac.data) return <Card><PageLoader label="Загружаем матрицу прав…" /></Card>;
  if (rbac.error && !rbac.data) return <ErrorState message={rbac.error} onRetry={rbac.reload} />;
  if (!rbac.data) return null;

  const roles: string[] = rbac.data.roles ?? [];
  const editableRoles = roles.filter((r) => r !== "SUPER_ADMIN");
  const labels = (code: string) => permissionsMeta.find((p) => p.code === code);
  const groups = [...new Set(permissionsMeta.map((p) => p.group))];

  function toggle(role: string, code: string) {
    if (!canEdit || role === "SUPER_ADMIN") return;
    if (role === "ADMIN" && ADMIN_LOCKED.includes(code)) return;
    setDraft((d) => {
      const cur = new Set(d[role] ?? []);
      if (cur.has(code)) cur.delete(code);
      else cur.add(code);
      return { ...d, [role]: [...cur] };
    });
  }

  function isDirty(role: string) {
    const a = [...(draft[role] ?? [])].sort().join(",");
    const b = [...(rbac.data.matrix[role] ?? [])].sort().join(",");
    return a !== b;
  }

  function resetRole(role: string) {
    setDraft((d) => ({ ...d, [role]: [...(rbac.data.matrix[role] ?? [])] }));
  }

  async function saveRole(role: string) {
    setBusyRole(role);
    try {
      await api.put("/api/rbac", { role, permissions: draft[role] ?? [] });
      toast.success(`Права роли «${roleLabels[role] ?? role}» сохранены. Изменения вступили в силу сразу.`);
      rbac.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-sm text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <span>
          Матрица прав — глобальная для всех центров, поэтому изменять её может только{" "}
          <span className="font-medium text-ink">суперадминистратор платформы</span>; администратор центра видит её в режиме просмотра. Роль «Суперадминистратор» неизменяема и всегда имеет все права. У роли «Администратор» нельзя отнять права управления пользователями, настройками и ролями — это защищает центр от блокировки. Изменения применяются к новым запросам немедленно.
        </span>
      </div>

      {editableRoles.map((role) => {
        const granted = new Set(draft[role] ?? []);
        const dirty = isDirty(role);
        return (
          <Card key={role} padded={false}>
            <div className="flex flex-col gap-3 border-b border-line/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
                  {roleLabels[role] ?? role}
                  <span className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted">{role}</span>
                  {dirty && <Badge tone="warning">Есть несохранённые изменения</Badge>}
                </h3>
                <p className="mt-0.5 text-xs text-muted">Отмечено прав: {granted.size} из {permissionsMeta.length}</p>
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => resetRole(role)} disabled={!dirty || busyRole !== null}>Сбросить</Button>
                  <Button size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={() => void saveRole(role)} loading={busyRole === role} disabled={!dirty || busyRole !== null}>Сохранить роль</Button>
                </div>
              )}
            </div>
            <div className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {groups.map((group) => (
                <div key={group}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{group}</p>
                  <div className="space-y-1.5">
                    {permissionsMeta.filter((p) => p.group === group).map((p) => {
                      const locked = !canEdit || (role === "ADMIN" && ADMIN_LOCKED.includes(p.code));
                      return (
                        <label key={p.code} className={cn("flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors", locked ? "cursor-default opacity-80" : "cursor-pointer hover:bg-ink/[0.035]")} title={p.code}>
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--c-primary))]"
                            checked={granted.has(p.code)}
                            disabled={locked}
                            onChange={() => toggle(role, p.code)}
                          />
                          <span className="leading-snug">{labels(p.code)?.label ?? p.code}{role === "ADMIN" && ADMIN_LOCKED.includes(p.code) ? <span className="ml-1 text-[10px] text-warning">обязательно</span> : null}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })}

      <Card>
        <SectionTitle title="Суперадминистратор" sub="Неизменяемая роль: полный доступ ко всем функциям, включая управление центрами (организациями)." />
        <div className="flex flex-wrap gap-1.5">
          {permissionsMeta.map((p) => (
            <span key={p.code} className="inline-flex items-center gap-1 rounded-lg border border-success/25 bg-success/[0.07] px-2 py-1 text-[11px] text-success">
              <CheckCircle2 className="h-3 w-3" /> {p.label}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}
