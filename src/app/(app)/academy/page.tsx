"use client";

import React, { useState } from "react";
import { CalendarDays, CheckCircle2, Flame, Plus, Sparkles, Trophy, Users } from "lucide-react";
import { api, errMsg, fmtDateTime } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/providers";
import { AnimatedNumber, SpotlightCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, SectionTitle, Skeleton, StatCard } from "@/components/ui";

interface AcademyEvent {
  id: number;
  title: string;
  description: string;
  event_type: string;
  xp_reward: number;
  starts_at: string;
  ends_at: string;
  group_name: string | null;
  participants: number;
  completed_count: number;
  myParticipation: { status: string; xp_awarded: number } | null;
}

interface AcademyData {
  items: AcademyEvent[];
  leaderboard: { student_id: number; full_name: string; completed: number; event_xp: number }[];
  myStudentId: number | null;
  canManage: boolean;
}

const TYPE_LABEL: Record<string, { label: string; tone: "primary" | "warning" | "secondary" | "success" }> = {
  challenge: { label: "Задача недели", tone: "primary" },
  tournament: { label: "Турнир", tone: "warning" },
  season: { label: "Сезон", tone: "secondary" },
  team_goal: { label: "Командная цель", tone: "success" },
};

export default function AcademyPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi<AcademyData>("/api/academy");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", eventType: "challenge", xpReward: "60", daysDuration: "14" });

  async function act(eventId: number, action: "join" | "complete") {
    setBusyId(eventId);
    try {
      const res = await api.post<{ status: string; xpAwarded: number; duplicate?: boolean }>(`/api/academy/${eventId}/join`, { action });
      if (action === "join") toast.success("Вы присоединились к событию!");
      else if (res.duplicate) toast.toast("Награда за это событие уже получена");
      else toast.success(`Событие завершено! Начислено +${res.xpAwarded} XP`);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  async function createEvent(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/api/academy", {
        title: form.title,
        description: form.description,
        eventType: form.eventType,
        xpReward: Number(form.xpReward),
        daysDuration: Number(form.daysDuration),
      });
      toast.success("Событие Live Academy создано");
      setOpenCreate(false);
      setForm({ title: "", description: "", eventType: "challenge", xpReward: "60", daysDuration: "14" });
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Academy"
        title="Турниры, челленджи и цели сезона"
        sub="Командные активности, задачи недели и честная система начисления XP с защитой от накрутки."
        actions={
          data?.canManage ? (
            <Button onClick={() => setOpenCreate(true)} icon={<Plus className="h-4 w-4" />}>
              Новое событие
            </Button>
          ) : undefined
        }
      />

      {loading && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}

      {error && (
        <Card className="card-pad">
          <EmptyState title="Ошибка загрузки Live Academy" text={error} action={<Button size="sm" variant="secondary" onClick={reload}>Повторить</Button>} />
        </Card>
      )}

      {data && (
        <>
          <StaggerGrid className="grid gap-4 sm:grid-cols-3">
            <StaggerItem>
              <StatCard label="Активные события" value={<AnimatedNumber value={data.items.length} />} icon={<Flame className="h-5 w-5" />} tone="primary" />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Всего участников"
                value={<AnimatedNumber value={data.items.reduce((s, e) => s + e.participants, 0)} />}
                icon={<Users className="h-5 w-5" />}
                tone="secondary"
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Завершено учениками"
                value={<AnimatedNumber value={data.items.reduce((s, e) => s + e.completed_count, 0)} />}
                icon={<Trophy className="h-5 w-5" />}
                tone="warning"
              />
            </StaggerItem>
          </StaggerGrid>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-8">
              {data.items.length === 0 ? (
                <Card className="card-pad">
                  <EmptyState icon={<Sparkles className="h-6 w-6" />} title="Событий пока нет" text="Администратор или преподаватель может запустить первый челлендж." />
                </Card>
              ) : (
                data.items.map((ev) => {
                  const meta = TYPE_LABEL[ev.event_type] ?? TYPE_LABEL.challenge;
                  const part = ev.myParticipation;
                  return (
                    <SpotlightCard key={ev.id} className="card-pad">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {ev.group_name && <Badge tone="muted">{ev.group_name}</Badge>}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-ink">{ev.title}</h3>
                        </div>
                        <span className="kpi-num rounded-xl border border-primary/35 bg-primary/15 px-3 py-1.5 text-sm text-primary">
                          +{ev.xp_reward} XP
                        </span>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-ink-2">{ev.description}</p>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5" /> до {fmtDateTime(ev.ends_at)}
                          </span>
                          <span>Участников: {ev.participants}</span>
                          <span>Выполнили: {ev.completed_count}</span>
                        </div>

                        {data.myStudentId && (
                          <div className="flex items-center gap-2">
                            {part?.status === "completed" ? (
                              <Badge tone="success">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Выполнено (+{part.xp_awarded} XP)
                              </Badge>
                            ) : part?.status === "joined" ? (
                              <Button size="sm" loading={busyId === ev.id} onClick={() => act(ev.id, "complete")}>
                                Подтвердить выполнение
                              </Button>
                            ) : (
                              <Button size="sm" variant="secondary" loading={busyId === ev.id} onClick={() => act(ev.id, "join")}>
                                Участвовать
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </SpotlightCard>
                  );
                })
              )}
            </div>

            <div className="min-w-0 lg:col-span-4">
              <Card className="card-pad">
                <SectionTitle title="Лидеры Live Academy" sub="По заработанному XP в событиях" />
                {data.leaderboard.length === 0 ? (
                  <EmptyState title="Рейтинг формируется" text="Присоединитесь к задаче недели и получите первые XP." />
                ) : (
                  <div className="space-y-2">
                    {data.leaderboard.map((row, idx) => (
                      <div key={row.student_id} className="surface-solid flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="kpi-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                            {idx + 1}
                          </span>
                          <span className="truncate font-medium text-ink">{row.full_name}</span>
                        </div>
                        <span className="kpi-num shrink-0 text-secondary">+{row.event_xp} XP</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Новое событие Live Academy">
        <form onSubmit={createEvent} className="space-y-4">
          <Field label="Название" required>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Например: Спринт алгоритмов"
              className="input"
            />
          </Field>
          <Field label="Описание условий" required>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Что нужно выполнить для получения XP"
              className="input"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Тип">
              <select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })} className="input">
                <option value="challenge">Задача недели</option>
                <option value="tournament">Турнир</option>
                <option value="season">Сезонная цель</option>
                <option value="team_goal">Командная цель</option>
              </select>
            </Field>
            <Field label="Награда XP">
              <input type="number" min={10} max={500} value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: e.target.value })} className="input" />
            </Field>
            <Field label="Длительность (дней)">
              <input type="number" min={1} max={90} value={form.daysDuration} onChange={(e) => setForm({ ...form, daysDuration: e.target.value })} className="input" />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpenCreate(false)}>Отмена</Button>
            <Button type="submit" loading={creating}>Создать событие</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
