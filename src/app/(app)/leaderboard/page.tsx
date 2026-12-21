"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Crown, Medal, ShieldOff, Sparkles, Trophy, Users } from "lucide-react";
import { fmtNum } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { Avatar, Button, Card, EmptyState, ErrorState, LevelPill, PageHeader, PageLoader, Select, SectionTitle, StatCard, TableSkeleton, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Scope = "center" | "group" | "course";

interface Row {
  rank: number;
  studentId: number;
  name: string;
  avatarColor: string | null;
  xp: number;
  level: number;
  levelName: string;
}

export default function LeaderboardPage() {
  const { role, can, loading: meLoading } = useMe();
  const [scope, setScope] = useState<Scope>("center");
  const [scopeId, setScopeId] = useState("");
  const groups = useApi<{ items: any[] }>(can("groups.view") ? "/api/groups" : null);
  const courses = useApi<{ items: any[] }>(can("courses.view") ? "/api/courses" : null);

  const ready = !meLoading && (scope === "center" || Boolean(scopeId));
  const url = ready ? `/api/leaderboard?scope=${scope}${scope !== "center" ? `&id=${scopeId}` : ""}` : null;
  const { data, error, loading, reload } = useApi<any>(url);

  if (meLoading) return <PageLoader label="Загружаем рейтинг…" />;

  const rows: Row[] = data?.rows ?? [];
  const me = data?.me;
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);
  const showAllNames = role !== "STUDENT" && role !== "PARENT";

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Развитие"
        title="Рейтинг учеников"
        sub="Топ учеников по сумме XP за всё время. В рейтинг попадают только лучшие — платформа не показывает отстающих и не сравнивает «слабых» публично. Учитываются только активные начисления из реестра XP."
      />

      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div>
            <p className="label">Область рейтинга</p>
            <div className="flex rounded-xl border border-line/15 bg-ink/[0.03] p-1">
              {([
                ["center", "Весь центр"],
                ["group", "Группа"],
                ["course", "Курс"],
              ] as const).filter(([k]) => k === "center" || (k === "group" && can("groups.view")) || (k === "course" && can("courses.view"))).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setScope(k);
                    setScopeId("");
                  }}
                  className={cn("rounded-lg px-3 py-1.5 text-xs font-medium transition-all", scope === k ? "bg-primary text-white" : "text-muted hover:text-ink")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {scope === "group" && (
            <div className="w-full sm:w-72">
              <p className="label">Группа</p>
              <Select value={scopeId} onChange={(e) => setScopeId(e.target.value)} aria-label="Выбрать группу">
                <option value="">Выберите группу…</option>
                {(groups.data?.items ?? []).map((g: any) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </div>
          )}
          {scope === "course" && (
            <div className="w-full sm:w-72">
              <p className="label">Курс</p>
              <Select value={scopeId} onChange={(e) => setScopeId(e.target.value)} aria-label="Выбрать курс">
                <option value="">Выберите курс…</option>
                {(courses.data?.items ?? []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </Select>
            </div>
          )}
          {data?.enabled && rows.length > 0 && (
            <p className="text-xs text-muted sm:ml-auto sm:pb-2.5">
              {rows.length === 1 ? "1 место" : `Топ-${rows.length}`}{typeof data.total === "number" ? ` из ${data.total} учеников` : ""}
            </p>
          )}
        </div>
      </Card>

      {!ready ? (
        <Card>
          <EmptyState icon={<Trophy className="h-5 w-5" />} title="Выберите область рейтинга" text="Чтобы увидеть рейтинг группы или курса, выберите её в списке выше." />
        </Card>
      ) : loading && !data ? (
        <Card><TableSkeleton rows={6} /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.enabled ? (
        <Card>
          <EmptyState
            icon={<ShieldOff className="h-5 w-5" />}
            title={data?.reason === "private" ? "Рейтинг скрыт настройками центра" : "Рейтинг отключён"}
            text={
              data?.reason === "private"
                ? "Публичный рейтинг центра отключён администратором. Рейтинги по вашим группам и курсам остаются доступны."
                : "Администратор отключил рейтинг в настройках геймификации. XP и уровни продолжают работать."
            }
            action={data?.reason === "private" && can("groups.view") ? <Button onClick={() => setScope("group")}>Рейтинг по группе</Button> : undefined}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<Trophy className="h-5 w-5" />} title="В рейтинге пока никого нет" text="Как только ученики начнут получать XP за занятия, задания и проекты, они появятся в рейтинге." />
        </Card>
      ) : (
        <>
          {/* Podium */}
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            {[podium[1], podium[0], podium[2]].map((r, idx) => {
              if (!r) return <div key={`empty-${idx}`} className="hidden sm:block" />;
              const place = r.rank;
              const isFirst = place === 1;
              return (
                <div
                  key={r.studentId}
                  className={cn(
                    "card card-pad relative overflow-hidden text-center",
                    isFirst ? "order-1 border-warning/40 sm:order-2 sm:-mt-3 sm:pb-8" : place === 2 ? "order-2 sm:order-1 sm:mt-2" : "order-3 sm:mt-5",
                  )}
                >
                  <div className={cn("pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full blur-3xl", isFirst ? "bg-warning/30" : place === 2 ? "bg-secondary/20" : "bg-accent/20")} />
                  <div className="relative">
                    <span className={cn("mx-auto flex h-10 w-10 items-center justify-center rounded-2xl", isFirst ? "bg-warning/20 text-warning" : place === 2 ? "bg-secondary/20 text-secondary" : "bg-accent/20 text-accent")}>
                      {isFirst ? <Crown className="h-5 w-5" /> : place === 2 ? <Medal className="h-5 w-5" /> : <Award className="h-5 w-5" />}
                    </span>
                    <div className="relative mx-auto mt-3 w-fit">
                      <Avatar name={r.name} color={r.avatarColor} size={isFirst ? 72 : 60} className={isFirst ? "text-xl" : ""} />
                      <span className={cn("absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ring-2 ring-[rgb(var(--c-surface))]", isFirst ? "bg-warning text-[#1a1300]" : place === 2 ? "bg-secondary text-[#06222a]" : "bg-accent")}>{place}</span>
                    </div>
                    <p className="mt-3 truncate font-display text-base font-semibold">{r.name}</p>
                    <p className="mt-0.5 text-xs text-muted">{r.levelName} · уровень {r.level}</p>
                    <p className={cn("mt-2 font-display text-2xl font-bold", isFirst ? "text-warning" : "text-ink")}>{fmtNum(r.xp)} <span className="text-sm font-semibold text-muted">XP</span></p>
                  </div>
                </div>
              );
            })}
          </div>

          {me && (
            <Card className="mb-5 border-primary/30 bg-primary/[0.05]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/20 text-accent"><Sparkles className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">Ваша позиция в рейтинге</p>
                  <p className="font-display text-lg font-semibold">#{me.rank} <span className="text-sm font-normal text-muted">· {me.levelName}, уровень {me.level}</span></p>
                </div>
                <p className="font-display text-2xl font-bold text-accent">{fmtNum(me.xp)} <span className="text-sm text-muted">XP</span></p>
              </div>
              {me.rank > rows.length && <p className="mt-2 text-xs text-muted">Вы пока вне топ-{rows.length}. Продолжайте учиться — и окажетесь на пьедестале!</p>}
            </Card>
          )}

          {rest.length > 0 && (
            <Card padded={false}>
              <div className="p-4 pb-0 sm:p-5 sm:pb-0">
                <SectionTitle title="Далее в рейтинге" sub={showAllNames ? "Нажмите на имя, чтобы открыть профиль ученика" : "Список лучших учеников"} />
              </div>
              <div className="divide-y divide-border/60 md:hidden">
                {rest.map((r) => (
                  <div key={r.studentId} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-7 shrink-0 font-display text-sm font-bold text-muted">#{r.rank}</span>
                      <Avatar name={r.name} color={r.avatarColor} size={32} />
                      <div className="min-w-0">
                        {showAllNames ? (
                          <Link href={`/students/${r.studentId}`} className="block truncate text-sm font-medium hover:text-accent">{r.name}</Link>
                        ) : (
                          <span className="block truncate text-sm font-medium">{r.name}</span>
                        )}
                        <span className="text-[11px] text-muted">{r.levelName} · ур. {r.level}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-accent">{fmtNum(r.xp)} XP</span>
                  </div>
                ))}
              </div>
              <div className="hidden table-wrap md:block">
                <table className="w-full min-w-[560px]">
                  <thead className="border-b border-line/10">
                    <tr>
                      <th className="th w-16">Место</th>
                      <th className="th">Ученик</th>
                      <th className="th">Уровень</th>
                      <th className="th text-right">XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/8">
                    {rest.map((r) => (
                      <tr key={r.studentId} className={cn("row-hover", me && r.studentId === -1 && "bg-primary/[0.05]")}>
                        <td className="td font-display text-base font-bold text-muted">#{r.rank}</td>
                        <td className="td">
                          <div className="flex items-center gap-3">
                            <Avatar name={r.name} color={r.avatarColor} size={34} />
                            {showAllNames ? (
                              <Link href={`/students/${r.studentId}`} className="font-medium hover:text-accent">{r.name}</Link>
                            ) : (
                              <span className="font-medium">{r.name}</span>
                            )}
                          </div>
                        </td>
                        <td className="td"><LevelPill level={r.level} name={r.levelName} /></td>
                        <td className="td text-right font-semibold text-accent">{fmtNum(r.xp)} XP</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <StatCard label="Лидер рейтинга" value={rows[0]?.name ?? "—"} hint={`${fmtNum(rows[0]?.xp ?? 0)} XP · ${rows[0]?.levelName ?? ""}`} icon={<Trophy className="h-5 w-5" />} tone="warning" />
            <StatCard label="Участников в топе" value={rows.length} hint="рейтинг показывает только лучших" icon={<Users className="h-5 w-5" />} tone="primary" />
            <StatCard label="Как растёт XP" value="Реестр" hint="посещения, задания, модули, проекты, достижения" icon={<Sparkles className="h-5 w-5" />} tone="secondary" />
          </div>
        </>
      )}
    </div>
  );
}
