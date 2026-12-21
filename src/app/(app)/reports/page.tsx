"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { errMsg, fmtNum, SOURCE_RU } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import { ReportTrendChart, XpSourceChart } from "@/components/charts";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, PageHeader, PageLoader, ProgressBar, SectionTitle, Select, StatCard, TableSkeleton, cn } from "@/components/ui";
import { addDaysYmd, startOfDayIso, ymdInTz } from "@/lib/tz";

/* eslint-disable @typescript-eslint/no-explicit-any */

const EXPORT_TYPES: { value: string; label: string; icon: React.ReactNode }[] = [
  { value: "attendance", label: "Посещаемость", icon: <CheckCircle2 className="h-4 w-4" /> },
  { value: "students", label: "Ученики", icon: <GraduationCap className="h-4 w-4" /> },
  { value: "xp", label: "Реестр XP", icon: <Sparkles className="h-4 w-4" /> },
  { value: "teachers", label: "Преподаватели", icon: <Users className="h-4 w-4" /> },
  { value: "groups", label: "Группы", icon: <BarChart3 className="h-4 w-4" /> },
];

export default function ReportsPage() {
  const { me, can, role, loading: meLoading } = useMe();
  const toast = useToast();
  const { locale } = useI18n();
  const tz = me?.org?.timezone || "UTC";
  const [from, setFrom] = useState(() => addDaysYmd(ymdInTz(new Date(), "UTC"), -29));
  const [to, setTo] = useState(() => ymdInTz(new Date(), "UTC"));
  const [tzInit, setTzInit] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [exportType, setExportType] = useState("attendance");
  const [exportFormat, setExportFormat] = useState<"csv" | "xlsx">("xlsx");
  const [exporting, setExporting] = useState(false);
  const [tab, setTab] = useState<"groups" | "students" | "teachers">("groups");

  useEffect(() => {
    if (me && !tzInit) {
      const todayTz = ymdInTz(new Date(), tz);
      setFrom(addDaysYmd(todayTz, -29));
      setTo(todayTz);
      setTzInit(true);
    }
  }, [me, tz, tzInit]);

  const groups = useApi<{ items: any[] }>(can("groups.view") ? "/api/groups" : null);
  const teachers = useApi<{ items: any[] }>(can("teachers.manage") ? "/api/teachers" : null);

  const { fromIso, toIso, query, periodError } = useMemo(() => {
    if (!from || !to) return { fromIso: "", toIso: "", query: "", periodError: null as string | null };
    if (to < from) return { fromIso: "", toIso: "", query: "", periodError: "Дата окончания должна быть позже даты начала" };
    const f = startOfDayIso(from, tz);
    const t = startOfDayIso(addDaysYmd(to, 1), tz);
    const q = `from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}${groupId ? `&groupId=${groupId}` : ""}${teacherId ? `&teacherId=${teacherId}` : ""}`;
    return { fromIso: f, toIso: t, query: q, periodError: null };
  }, [from, to, groupId, teacherId, tz]);

  const { data, error, loading, reload } = useApi<any>(!meLoading && query ? `/api/reports/overview?${query}` : null);

  if (meLoading) return <PageLoader label="Загружаем отчёты…" />;

  const exportUrl = (type: string, format: string) => `/api/reports/export?type=${type}&format=${format}&${query}`;
  const quickPresets: { label: string; days: number }[] = [
    { label: "7 дней", days: 7 },
    { label: "30 дней", days: 30 },
    { label: "90 дней", days: 90 },
  ];
  const canExport = can("reports.export");

  async function downloadExport() {
    if (periodError) {
      toast.error(periodError);
      return;
    }
    if (!query) return;
    setExporting(true);
    try {
      const res = await fetch(exportUrl(exportType, exportFormat), { credentials: "same-origin" });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || `Ошибка экспорта (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `edupulse-${exportType}-${from}.${exportFormat}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Отчёт «${EXPORT_TYPES.find((t) => t.value === exportType)?.label}» (${exportFormat.toUpperCase()}) скачан`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setExporting(false);
    }
  }

  const s = data?.summary;
  const periodLabel = `${from.split("-").reverse().join(".")} — ${to.split("-").reverse().join(".")}`;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Аналитика" : locale === "en" ? "Analytics" : "Аналитика"}
        title={locale === "kz" ? "Есептер және экспорт" : locale === "en" ? "Reports & Export" : "Отчёты и экспорт"}
        sub={
          role === "TEACHER"
            ? "Аналитика по вашим группам: посещаемость, динамика, ученики и начисленный XP. Экспорт доступен в CSV и XLSX."
            : "Аналитика центра за период: посещаемость по группам и ученикам, динамика, вклад преподавателей и XP. Экспорт в CSV/XLSX и печать в PDF."
        }
        actions={
          <>
            <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={reload} disabled={loading}>
              Обновить
            </Button>
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Печать / PDF
            </Button>
          </>
        }
      />

      {/* Filters */}
      <Card className="mb-5 no-print" padded={false}>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
          <Field label="С даты" className="w-full sm:w-44">
            <input className="input" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="По дату" className="w-full sm:w-44">
            <input className="input" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {quickPresets.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => {
                  setFrom(addDaysYmd(ymdInTz(new Date(), tz), -(p.days - 1)));
                  setTo(ymdInTz(new Date(), tz));
                }}
                className="rounded-lg border border-line/20 px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
              >
                {p.label}
              </button>
            ))}
          </div>
          {can("teachers.manage") && (
            <Field label="Преподаватель" className="w-full sm:w-52 lg:ml-auto">
              <Select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                <option value="">Все преподаватели</option>
                {(teachers.data?.items ?? []).map((t: any) => (
                  <option key={t.id} value={t.id}>{t.full_name}</option>
                ))}
              </Select>
            </Field>
          )}
          {can("groups.view") && (
            <Field label="Группа" className={cn("w-full sm:w-56", !can("teachers.manage") && "lg:ml-auto")}>
              <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="">{role === "TEACHER" ? "Все мои группы" : "Все группы центра"}</option>
                {(groups.data?.items ?? []).map((g: any) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        {periodError && <p className="border-t border-danger/20 bg-danger/[0.07] px-4 py-2.5 text-sm text-danger">{periodError}</p>}
      </Card>

      {/* Printable header */}
      <div className="mb-4 hidden print:block">
        <h1 className="font-display text-2xl font-bold">EduPulse · Отчёт об успеваемости</h1>
        <p className="mt-1 text-sm text-muted">
          {me?.org?.name} · период: {periodLabel} · часовой пояс: {tz}
          {groupId ? ` · группа: ${(groups.data?.items ?? []).find((g: any) => String(g.id) === groupId)?.name ?? ""}` : ""}
        </p>
      </div>

      {periodError ? null : loading && !data ? (
        <Card><TableSkeleton rows={8} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? null : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted no-print">
            <CalendarDays className="h-3.5 w-3.5" />
            Период: {periodLabel} · {tz} · групп в охвате: {data.period.groupIds.length}
            {data.period.groupIds.length === 0 && " · у вас пока нет групп для отчёта"}
          </div>

          {/* Summary */}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Посещаемость" value={`${s.rate}%`} hint={`отметок: ${fmtNum(s.total)} · присутствовали: ${fmtNum(s.present)}`} icon={<TrendingUp className="h-5 w-5" />} tone={s.rate >= 80 ? "success" : s.rate >= 60 ? "warning" : "danger"} />
            <StatCard label="Пропуски и опоздания" value={`${fmtNum(s.absent)} / ${fmtNum(s.late)}`} hint={`уважительных: ${fmtNum(s.excused)} · занятий: ${fmtNum(s.sessions)}`} icon={<ShieldAlert className="h-5 w-5" />} tone={s.absent === 0 ? "success" : "warning"} />
            <StatCard label="Учеников и групп" value={`${fmtNum(s.students)} / ${fmtNum(s.groups)}`} hint={`преподавателей: ${fmtNum(s.teachers)}`} icon={<GraduationCap className="h-5 w-5" />} tone="primary" />
            <StatCard label="Начислено XP" value={fmtNum(s.xpAwarded)} hint="только активные начисления за период" icon={<Sparkles className="h-5 w-5" />} tone="accent" />
          </div>

          {s.total === 0 && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-secondary/25 bg-secondary/[0.07] px-4 py-3 text-sm text-muted no-print">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
              За выбранный период в охвате нет отметок посещаемости. Попробуйте увеличить период или выбрать другую группу — при этом отчёт по ученикам, группам и XP всё равно доступен.
            </div>
          )}

          {/* Charts + Analytics 3D */}
          <div className="mb-6 grid gap-5 xl:grid-cols-[1.45fr_1fr_0.75fr]">
            <Card variant="data">
              <SectionTitle title="Динамика посещаемости" sub="Ежедневные отметки за период: присутствия, опоздания, пропуски" />
              {data.trend.some((t: any) => t.present + t.late + t.absent + t.excused > 0) ? (
                <ReportTrendChart data={data.trend} />
              ) : (
                <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="Нет данных для графика" text="За выбранный период отметок посещаемости нет." className="py-14" />
              )}
            </Card>
            <Card variant="data">
              <SectionTitle title="Структура XP" sub="Из чего складываются начисления за период" />
              {data.xpBySource.length > 0 ? (
                <XpSourceChart data={data.xpBySource.map((x: any) => ({ source: x.source, amount: x.amount, label: SOURCE_RU[x.source] ?? x.source }))} />
              ) : (
                <EmptyState icon={<Sparkles className="h-5 w-5" />} title="XP не начислялись" text="За период активных начислений XP нет." className="py-14" />
              )}
            </Card>
            <Card variant="elevated" className="surface-crystal hidden flex-col justify-between overflow-hidden xl:flex">
              <div>
                <p className="eyebrow text-primary">Analytics Core</p>
                <p className="mt-1 text-xs text-muted">Пространственная матрица данных</p>
              </div>
              <NeuralCoreDynamic size="sm" variant="analytics" mode="focus" />
            </Card>
          </div>

          {/* Detail tables */}
          <div className="mb-4 flex flex-wrap gap-1.5 no-print">
            {([
              ["groups", `Группы (${data.byGroup.length})`],
              ["students", `Ученики (${data.byStudent.length})`],
              ["teachers", `Преподаватели (${data.teachers.length})`],
            ] as const).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={cn("rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-all", tab === k ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
                {label}
              </button>
            ))}
          </div>

          {tab === "groups" && (
            <Card padded={false} className="mb-6">
              <div className="p-4 pb-0 sm:p-5 sm:pb-0"><SectionTitle title="Посещаемость по группам" /></div>
              {data.byGroup.length === 0 ? (
                <EmptyState icon={<Users className="h-5 w-5" />} title="Нет групп в охвате" />
              ) : (
                <div className="table-wrap">
                  <table className="w-full min-w-[860px]">
                    <thead className="border-b border-line/10">
                      <tr>
                        <th className="th">Группа</th>
                        <th className="th">Преподаватель</th>
                        <th className="th text-center">Учеников</th>
                        <th className="th text-center">Занятий</th>
                        <th className="th text-center">Отметок</th>
                        <th className="th text-center">Н/О/У</th>
                        <th className="th w-48">Посещаемость</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/8">
                      {data.byGroup.map((g: any) => (
                        <tr key={g.groupId} className="row-hover">
                          <td className="td">
                            <p className="font-medium">{g.group}</p>
                            <p className="text-xs text-muted">{g.course || "—"}</p>
                          </td>
                          <td className="td text-muted">{g.teacher || "—"}</td>
                          <td className="td text-center">{g.members}</td>
                          <td className="td text-center">{g.sessions}</td>
                          <td className="td text-center">{g.total}</td>
                          <td className="td text-center text-xs text-muted">{g.absent} / {g.late} / {g.excused}</td>
                          <td className="td">
                            <div className="flex items-center gap-2">
                              <ProgressBar className="w-24" value={g.rate} tone={g.rate >= 80 ? "success" : g.rate >= 60 ? "warning" : "danger"} />
                              <span className="text-xs font-semibold">{g.total ? `${g.rate}%` : "—"}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {tab === "students" && (
            <Card padded={false} className="mb-6">
              <div className="p-4 pb-0 sm:p-5 sm:pb-0">
                <SectionTitle title="Ученики в охвате" sub="Отсортировано по возрастанию посещаемости — в первую очередь те, кому нужна поддержка" />
              </div>
              {data.byStudent.length === 0 ? (
                <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="Нет учеников в охвате" />
              ) : (
                <div className="table-wrap">
                  <table className="w-full min-w-[880px]">
                    <thead className="border-b border-line/10">
                      <tr>
                        <th className="th">Ученик</th>
                        <th className="th">Группы</th>
                        <th className="th text-center">Отметок</th>
                        <th className="th text-center">Н</th>
                        <th className="th text-center">О</th>
                        <th className="th text-center">У</th>
                        <th className="th text-center">XP за период</th>
                        <th className="th w-44">Посещаемость</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/8">
                      {data.byStudent.map((st: any) => (
                        <tr key={st.studentId} className="row-hover">
                          <td className="td">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={st.name} size={32} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{st.name}</p>
                                <p className="truncate text-xs text-muted">{st.grade || st.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="td max-w-[220px] truncate text-xs text-muted">{st.groups || "—"}</td>
                          <td className="td text-center">{st.total}</td>
                          <td className="td text-center text-danger">{st.absent}</td>
                          <td className="td text-center text-warning">{st.late}</td>
                          <td className="td text-center text-secondary">{st.excused}</td>
                          <td className="td text-center font-semibold text-accent">+{st.xp}</td>
                          <td className="td">
                            <div className="flex items-center gap-2">
                              <ProgressBar className="w-20" value={st.rate} tone={st.rate >= 80 ? "success" : st.rate >= 60 ? "warning" : "danger"} />
                              <span className="text-xs font-semibold">{st.total ? `${st.rate}%` : "—"}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {tab === "teachers" && (
            <Card padded={false} className="mb-6">
              <div className="p-4 pb-0 sm:p-5 sm:pb-0"><SectionTitle title="Преподаватели в охвате" sub="Группы, ученики, проведённые занятия и средняя посещаемость" /></div>
              {data.teachers.length === 0 ? (
                <EmptyState icon={<Users className="h-5 w-5" />} title="Преподавателей в охвате нет" />
              ) : (
                <div className="table-wrap">
                  <table className="w-full min-w-[760px]">
                    <thead className="border-b border-line/10">
                      <tr>
                        <th className="th">Преподаватель</th>
                        <th className="th">Специализация</th>
                        <th className="th text-center">Групп</th>
                        <th className="th text-center">Учеников</th>
                        <th className="th text-center">Занятий</th>
                        <th className="th">Средняя посещаемость</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/8">
                      {data.teachers.map((t: any) => (
                        <tr key={t.id} className="row-hover">
                          <td className="td">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={t.teacher} size={32} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{t.teacher}</p>
                                <p className="truncate text-xs text-muted">{t.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="td text-muted">{t.specialization || "—"}</td>
                          <td className="td text-center">{t.groups}</td>
                          <td className="td text-center">{t.students}</td>
                          <td className="td text-center">{t.sessions}</td>
                          <td className="td">
                            <div className="flex items-center gap-2">
                              <ProgressBar className="w-24" value={t.average} tone={t.average >= 80 ? "success" : t.average >= 60 ? "warning" : "danger"} />
                              <span className="text-xs font-semibold">{t.total ? `${t.average}%` : "—"}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* Export */}
          {canExport && (
            <Card className="no-print">
              <SectionTitle title="Экспорт отчёта" sub="Файл формируется на сервере с учётом ваших прав и выбранных фильтров. Каждый экспорт записывается в журнал аудита." />
              <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
                <div className="space-y-4">
                  <div>
                    <p className="label">Что выгрузить</p>
                    <div className="flex flex-wrap gap-1.5">
                      {EXPORT_TYPES.map((t) => (
                        <button key={t.value} type="button" onClick={() => setExportType(t.value)} className={cn("inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all", exportType === t.value ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
                          {t.icon} {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="label">Формат файла</p>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        ["xlsx", "Excel (XLSX)", <FileSpreadsheet key="x" className="h-4 w-4" />],
                        ["csv", "CSV (для таблиц и импорта)", <FileText key="c" className="h-4 w-4" />],
                      ] as const).map(([k, label, icon]) => (
                        <button key={k} type="button" onClick={() => setExportFormat(k)} className={cn("inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all", exportFormat === k ? "border-primary/50 bg-primary/15 text-accent" : "border-line/15 text-muted hover:text-ink")}>
                          {icon} {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <Button
                  className="w-full justify-center lg:w-auto"
                  disabled={!query || exporting}
                  loading={exporting}
                  icon={<Download className="h-4 w-4" />}
                  onClick={() => void downloadExport()}
                >
                  Скачать {exportFormat.toUpperCase()}
                </Button>
              </div>
              <div className="mt-4 grid gap-2 text-xs text-muted sm:grid-cols-3">
                <p className="flex gap-2"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> CSV: UTF-8 с BOM, разделитель «;», защита от формул-инъекций.</p>
                <p className="flex gap-2"><FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> XLSX: оформленная таблица с фильтрами и закреплённой шапкой.</p>
                <p className="flex gap-2"><Printer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" /> PDF: кнопка «Печать / PDF» — сохраните страницу в PDF через диалог печати браузера.</p>
              </div>
            </Card>
          )}

          {!canExport && (
            <p className="text-xs text-muted no-print">Экспорт файлов недоступен для вашей роли. Вы можете распечатать отчёт или сохранить его в PDF кнопкой «Печать / PDF».</p>
          )}
        </>
      )}
    </div>
  );
}
