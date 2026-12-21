"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Award, Code2, ExternalLink, FolderKanban, GitBranch, Globe, Lock, Sparkles, Star } from "lucide-react";
import { useApi } from "@/lib/hooks";
import { fmtDate, initials } from "@/lib/client";
import { resolveProjectCover } from "@/lib/media";
import { Badge, Button, Card, PageLoader, RarityBadge, SafeImage, SectionTitle, cn } from "@/components/ui";

interface PublicPortfolio {
  slug: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  level: number;
  levelName: string;
  xp: number;
  skills: string[];
  projects: {
    id: number;
    title: string;
    description: string | null;
    category: string | null;
    github_url: string | null;
    demo_url: string | null;
    image_url: string | null;
    technologies: string | null;
    course: string | null;
    course_color: string | null;
    created_at: string;
  }[];
  achievements: { name: string; description: string; icon: string; rarity: string }[];
}

function safeUrl(url: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

export function PublicPortfolioView({ slug }: { slug: string }) {
  const { data, error, loading, reload } = useApi<PublicPortfolio>(`/api/public/portfolio/${encodeURIComponent(slug)}`);
  const [cat, setCat] = useState("");

  if (loading) return <div className="min-h-screen bg-bg"><PageLoader label="Открываем портфолио…" /></div>;
  if (error || !data) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
        <div className="mesh pointer-events-none absolute inset-0 opacity-50" />
        <div className="card relative max-w-md p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-line/15 text-muted">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">Портфолио недоступно</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {error || "Эта страница не найдена или портфолио ещё не прошло модерацию. Владелец может открыть доступ из личного кабинета."}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="secondary" onClick={reload}>Обновить</Button>
            <Link href="/" className="btn-primary">На главную</Link>
          </div>
        </div>
      </div>
    );
  }

  const p = data;
  const categories = [...new Set(p.projects.map((pr) => pr.category).filter(Boolean) as string[])];
  const visibleProjects = cat ? p.projects.filter((pr) => pr.category === cat) : p.projects;
  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <div className="mesh pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-80" />
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> EduPulse
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-ink/[0.03] px-3 py-1.5 text-xs text-muted">
            <Lock className="h-3.5 w-3.5 text-success" /> Проверено модератором
          </span>
        </div>

        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="glass-strong mt-8 rounded-3xl p-6 shadow-soft sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-primary via-accent to-secondary font-display text-3xl font-extrabold text-white shadow-glow">
              {initials(p.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow mb-2">Портфолио ученика</p>
              <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{p.displayName}</h1>
              {p.headline && <p className="mt-2 text-base text-muted sm:text-lg">{p.headline}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="badge bg-primary/20 text-accent">
                  <Star className="h-3 w-3" /> Уровень {p.level} · {p.levelName}
                </span>
                <span className="badge bg-warning/15 text-warning">{p.xp} XP</span>
                <span className="badge bg-line/15 text-muted">{p.projects.length} проектов</span>
              </div>
            </div>
          </div>
          {p.bio && <p className="mt-6 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-muted sm:text-base">{p.bio}</p>}
          <p className="mt-5 text-[11px] text-muted">
            Публичная страница не содержит фамилии, контактов и иных персональных данных несовершеннолетнего. Проекты опубликованы с согласия ученика и после модерации.
          </p>
        </motion.section>

        {p.skills.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {p.skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-ink/[0.03] px-3 py-1.5 text-xs font-medium">
                <Code2 className="h-3.5 w-3.5 text-secondary" /> {s}
              </span>
            ))}
          </div>
        )}

        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SectionTitle title={<span className="inline-flex items-center gap-2"><FolderKanban className="h-5 w-5 text-accent" /> Проекты</span>} sub="Только опубликованные и видимые проекты" />
            {categories.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setCat("")} className={`rounded-lg px-2.5 py-1 text-xs font-medium ${!cat ? "bg-primary text-white" : "bg-surface text-muted hover:text-ink"}`}>Все</button>
                {categories.map((c) => (
                  <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-lg px-2.5 py-1 text-xs font-medium ${cat === c ? "bg-primary text-white" : "bg-surface text-muted hover:text-ink"}`}>{c}</button>
                ))}
              </div>
            )}
          </div>
          {visibleProjects.length === 0 ? (
            <Card className="text-center text-sm text-muted">Опубликованных проектов пока нет.</Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {visibleProjects.map((pr, i) => {
                const gh = safeUrl(pr.github_url);
                const demo = safeUrl(pr.demo_url);
                const cover = resolveProjectCover(pr.category, safeUrl(pr.image_url), i);
                return (
                  <motion.article
                    key={pr.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.05 }}
                    className="card card-hover flex flex-col overflow-hidden"
                    style={{ borderTopColor: pr.course_color ? `${pr.course_color}88` : undefined, borderTopWidth: 2 }}
                  >
                    <div className="relative h-44 w-full overflow-hidden">
                      <SafeImage src={cover.url} alt={pr.title} fallbackColor={pr.course_color || "#8B5CF6"} className="h-full w-full" />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {pr.category && <Badge tone="accent">{pr.category}</Badge>}
                        {pr.course && <Badge tone="muted">{pr.course}</Badge>}
                      </div>
                      <h3 className="mt-3 font-display text-lg font-semibold">{pr.title}</h3>
                      {pr.description && <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-relaxed text-muted">{pr.description}</p>}
                      {pr.technologies && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {pr.technologies.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10).map((t) => (
                            <span key={t} className="rounded-md bg-ink/[0.05] px-2 py-1 font-mono text-[11px] text-muted">{t}</span>
                          ))}
                        </div>
                      )}
                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-line/10 pt-4">
                        <span className="text-[11px] text-muted">{fmtDate(pr.created_at)}</span>
                        <div className="flex gap-2">
                          {gh && (
                            <a href={gh} target="_blank" rel="noopener noreferrer nofollow" className="btn-secondary btn-sm">
                              <GitBranch className="h-3.5 w-3.5" /> Код
                            </a>
                          )}
                          {demo && (
                            <a href={demo} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary btn-sm">
                              <Globe className="h-3.5 w-3.5" /> Демо <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>

        {p.achievements.length > 0 && (
          <section className="mt-10">
            <SectionTitle title={<span className="inline-flex items-center gap-2"><Award className="h-5 w-5 text-warning" /> Достижения</span>} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.achievements.map((a, i) => (
                <div key={`${a.name}-${i}`} className={cn("card flex items-start gap-3 p-4")}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{a.name}</p>
                      <RarityBadge rarity={a.rarity} />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{a.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-14 flex flex-col items-center gap-2 border-t border-line/10 pt-8 text-center text-xs text-muted">
          <p>Портфолио создано на платформе EduPulse · публикация прошла модерацию</p>
          <Link href="/login" className="link">Войти в EduPulse</Link>
        </footer>
      </div>
    </div>
  );
}
