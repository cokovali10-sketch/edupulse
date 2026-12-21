"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Compass, Layers, Sparkles, Target } from "lucide-react";
import { useApi } from "@/lib/hooks";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";
import { AnimatedNumber, ScrollReveal, SpotlightCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { Badge, Card, EmptyState, PageHeader, ProgressBar, ProgressRing, SectionTitle, Skeleton, StatCard } from "@/components/ui";

interface KnowledgeMapData {
  student: { id: number; name: string } | null;
  availableStudents: { id: number; name: string }[];
  courses: {
    courseId: number;
    groupId: number;
    groupName: string;
    title: string;
    level: string;
    color: string;
    attendanceRate: number;
    progress: number;
    weakReasons: string[];
    modules: {
      id: number;
      title: string;
      description: string | null;
      position: number;
      xp_reward: number;
      status: "mastered" | "in_progress" | "planned";
      lessons: { id: number; title: string; duration_min: number }[];
    }[];
  }[];
  intelligence: {
    masteredCount: number;
    inProgressCount: number;
    weakCount: number;
    recommendations: { title: string; reason: string; href: string; priority: "high" | "medium" | "low" }[];
    nextSteps: { step: number; title: string; course: string; xpReward: number; href: string }[];
  };
}

export default function KnowledgeMapPage() {
  const [studentId, setStudentId] = useState<string>("");
  const [selectedModule, setSelectedModule] = useState<{
    course: string;
    courseId: number;
    mod: KnowledgeMapData["courses"][number]["modules"][number];
  } | null>(null);

  const q = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  const { data, loading, error, reload } = useApi<KnowledgeMapData>(`/api/knowledge-map${q}`);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Eduverse Intelligence"
        title="Карта знаний и маршрут обучения"
        sub="Интерактивный граф освоения модулей, выявление слабых тем и адаптивный план следующих шагов."
        actions={
          data && data.availableStudents.length > 1 ? (
            <select
              value={studentId || String(data.student?.id ?? "")}
              onChange={(e) => {
                setStudentId(e.target.value);
                setSelectedModule(null);
              }}
              className="input w-auto min-w-[200px] text-xs"
              aria-label="Выбрать ученика"
            >
              {data.availableStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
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
          <EmptyState title="Не удалось загрузить карту знаний" text={error} action={<button type="button" onClick={reload} className="btn-secondary btn-sm">Повторить</button>} />
        </Card>
      )}

      {data && !data.student && (
        <Card className="card-pad">
          <EmptyState icon={<Compass className="h-6 w-6" />} title="Нет привязанных курсов" text="Запишитесь в учебную группу, чтобы построить интерактивную карту знаний." />
        </Card>
      )}

      {data && data.student && (
        <>
          <StaggerGrid className="grid gap-4 sm:grid-cols-3">
            <StaggerItem>
              <StatCard
                label="Освоено модулей"
                value={<AnimatedNumber value={data.intelligence.masteredCount} />}
                hint={`Ученик: ${data.student.name}`}
                icon={<CheckCircle2 className="h-5 w-5" />}
                tone="success"
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="В активном изучении"
                value={<AnimatedNumber value={data.intelligence.inProgressCount} />}
                hint="Текущие модули траектории"
                icon={<Target className="h-5 w-5" />}
                tone="primary"
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Требуют внимания"
                value={<AnimatedNumber value={data.intelligence.weakCount} />}
                hint="На основе оценок и посещаемости"
                icon={<AlertTriangle className="h-5 w-5" />}
                tone={data.intelligence.weakCount > 0 ? "warning" : "secondary"}
              />
            </StaggerItem>
          </StaggerGrid>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Interactive Knowledge Graph */}
            <div className="min-w-0 space-y-4 lg:col-span-8">
              {data.courses.length === 0 ? (
                <Card className="card-pad">
                  <EmptyState title="Активных курсов нет" text="У ученика пока нет активных групп с привязанным курсом." />
                </Card>
              ) : (
                data.courses.map((course) => (
                  <ScrollReveal key={course.groupId}>
                    <SpotlightCard className="card-pad">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <ProgressRing value={course.progress} size={58} stroke={6} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-semibold sm:text-lg">{course.title}</h3>
                              <Badge tone="primary">{course.level}</Badge>
                            </div>
                            <p className="text-xs text-muted">
                              Группа {course.groupName} · Посещаемость {course.attendanceRate}%
                            </p>
                          </div>
                        </div>
                        <Link href={`/courses/${course.courseId}`} className="btn-secondary btn-sm">
                          Открыть курс <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {course.weakReasons.length > 0 && (
                        <div className="mt-3 rounded-xl border border-warning/35 bg-warning/10 px-3.5 py-2 text-xs text-warning">
                          <strong>Зона риска:</strong> {course.weakReasons.join(" · ")}
                        </div>
                      )}

                      {/* Connected Node Graph */}
                      <div className="mt-4 flex flex-col gap-3">
                        {course.modules.map((m, idx) => {
                          const isSelected = selectedModule?.mod.id === m.id;
                          const badgeTone = m.status === "mastered" ? "success" : m.status === "in_progress" ? "primary" : "muted";
                          const statusLabel = m.status === "mastered" ? "Освоено" : m.status === "in_progress" ? "В фокусе" : "Далее";
                          return (
                            <div key={m.id} className="relative pl-6">
                              {idx < course.modules.length - 1 && (
                                <span aria-hidden className="absolute left-[11px] top-7 bottom-[-14px] w-px bg-border" />
                              )}
                              <span
                                aria-hidden
                                className={`absolute left-1 top-3.5 h-3.5 w-3.5 rounded-full border-2 ${
                                  m.status === "mastered"
                                    ? "border-success bg-success"
                                    : m.status === "in_progress"
                                      ? "border-primary bg-primary shadow-[0_0_12px_rgb(var(--c-primary)/0.75)]"
                                      : "border-border bg-bg"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedModule({ course: course.title, courseId: course.courseId, mod: m })}
                                className={`surface-solid flex w-full flex-col gap-1.5 rounded-xl p-3.5 text-left transition-all hover:border-primary/50 ${
                                  isSelected ? "border-primary bg-elevated" : ""
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-ink">
                                    {idx + 1}. {m.title}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Badge tone={badgeTone}>{statusLabel}</Badge>
                                    <span className="kpi-num text-xs text-primary">+{m.xp_reward} XP</span>
                                  </div>
                                </div>
                                {m.description && <p className="text-xs text-ink-2 line-clamp-2">{m.description}</p>}
                                <div className="text-[11px] text-muted">Уроков в теме: {m.lessons.length}</div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </SpotlightCard>
                  </ScrollReveal>
                ))
              )}
            </div>

            {/* Right Rail: 3D Constellation + Learning Intelligence + Adaptive Path */}
            <div className="min-w-0 space-y-4 lg:col-span-4">
              <Card variant="elevated" className="surface-crystal overflow-hidden p-4">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-primary">Созвездие курсов</span>
                  <span className="text-muted">Learning Mode</span>
                </div>
                <NeuralCoreDynamic size="sm" variant="courses" mode="learning" />
              </Card>

              {selectedModule && (
                <Card variant="elevated" className="card-pad border-primary/40">
                  <SectionTitle title={selectedModule.mod.title} sub={selectedModule.course} />
                  {selectedModule.mod.description && <p className="mb-3 text-xs text-ink-2">{selectedModule.mod.description}</p>}
                  <div className="space-y-1.5">
                    {selectedModule.mod.lessons.length === 0 ? (
                      <p className="text-xs text-muted">Уроки ещё не добавлены.</p>
                    ) : (
                      selectedModule.mod.lessons.map((l) => (
                        <div key={l.id} className="surface-solid flex items-center justify-between rounded-lg px-3 py-2 text-xs">
                          <span className="truncate text-ink">{l.title}</span>
                          <span className="shrink-0 text-muted">{l.duration_min} мин</span>
                        </div>
                      ))
                    )}
                  </div>
                  <Link href={`/courses/${selectedModule.courseId}`} className="btn-primary btn-sm mt-4 w-full">
                    Перейти к модулю
                  </Link>
                </Card>
              )}

              <Card className="card-pad">
                <SectionTitle title="Адаптивный маршрут" sub="Следующие шаги траектории" />
                {data.intelligence.nextSteps.length === 0 ? (
                  <EmptyState title="Все текущие модули освоены!" />
                ) : (
                  <div className="space-y-2.5">
                    {data.intelligence.nextSteps.map((s) => (
                      <Link key={s.step} href={s.href} className="surface-solid block rounded-xl p-3 transition-colors hover:border-primary/45">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">Шаг {s.step}</span>
                          <span className="kpi-num text-xs text-secondary">+{s.xpReward} XP</span>
                        </div>
                        <div className="mt-1 text-sm font-medium text-ink">{s.title}</div>
                        <div className="text-[11px] text-muted">{s.course}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="card-pad">
                <SectionTitle title="Learning Intelligence" sub="Объяснимые рекомендации" />
                {data.intelligence.recommendations.length === 0 ? (
                  <EmptyState icon={<Sparkles className="h-5 w-5" />} title="Проблемных зон не найдено" text="Все задания и посещаемость в отличном состоянии." />
                ) : (
                  <div className="space-y-2.5">
                    {data.intelligence.recommendations.map((r, i) => (
                      <Link key={i} href={r.href} className="surface-solid block rounded-xl p-3 transition-colors hover:border-primary/45">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{r.title}</span>
                          <Badge tone={r.priority === "high" ? "warning" : "primary"}>
                            {r.priority === "high" ? "Важно" : "Шаг"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-muted">{r.reason}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
