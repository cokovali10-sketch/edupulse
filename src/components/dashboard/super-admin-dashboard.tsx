"use client";

import React from "react";
import Link from "next/link";
import { Building2, Globe, ShieldCheck, Users } from "lucide-react";
import { useApi } from "@/lib/hooks";
import { AnimatedNumber, ScrollReveal, SpotlightCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { Badge, Card, ProgressRing, SectionTitle } from "@/components/ui";
import { AdminDashboardView, type AdminDashData } from "./admin-dashboard";

export function SuperAdminDashboardView({
  d,
  filters,
  onFilterChange,
}: {
  d: AdminDashData;
  filters: { period: "week" | "month" | "year"; branchId: string; teacherId: string; groupId: string };
  onFilterChange: (patch: Partial<typeof filters>) => void;
}) {
  const orgs = useApi<{ items: { id: number; name: string; slug: string; timezone: string; is_demo: number; users?: number }[] }>("/api/organizations");
  const orgList = orgs.data?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Global System Command Banner */}
      <SpotlightCard className="relative overflow-hidden border-primary/35 p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
              <Globe className="h-3.5 w-3.5" /> Глобальный контроль системы
            </div>
            <h2 className="mt-3 font-display text-xl font-semibold tracking-[-0.02em] sm:text-3xl">
              Экосистема центров и RBAC-безопасность
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              Управление организациями, аудит событий, права ролей и сквозная аналитика текущего центра.
            </p>
          </div>

          <StaggerGrid className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <StaggerItem>
              <div className="glass-data rounded-2xl px-3 py-3 text-center sm:px-4">
                <div className="kpi-num text-xl text-primary sm:text-2xl">
                  <AnimatedNumber value={orgList.length || 1} />
                </div>
                <div className="text-[11px] text-muted">Центров</div>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="glass-data rounded-2xl px-3 py-3 text-center sm:px-4">
                <div className="kpi-num text-xl text-secondary sm:text-2xl">
                  <AnimatedNumber value={d.totals.students} />
                </div>
                <div className="text-[11px] text-muted">Учеников</div>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="glass-data flex items-center justify-center rounded-2xl px-2 py-2 sm:px-3">
                <ProgressRing value={d.attendance.rate} size={56} stroke={6} sub="посещ." />
              </div>
            </StaggerItem>
          </StaggerGrid>
        </div>

        <div className="relative mt-5 flex flex-wrap gap-2 border-t border-border/70 pt-4">
          <Link href="/users?tab=orgs" className="btn-secondary btn-sm">
            <Building2 className="h-3.5 w-3.5 text-primary" /> Организации ({orgList.length || 1})
          </Link>
          <Link href="/users?tab=audit" className="btn-secondary btn-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-secondary" /> Журнал аудита
          </Link>
          <Link href="/users" className="btn-secondary btn-sm">
            <Users className="h-3.5 w-3.5 text-sky" /> Пользователи и роли
          </Link>
        </div>
      </SpotlightCard>

      {orgList.length > 0 && (
        <Card className="card-pad">
          <SectionTitle title="Образовательные центры" sub="Активные организации в системе" action={<Link href="/users?tab=orgs" className="text-xs text-primary hover:underline">Управлять →</Link>} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {orgList.map((o) => (
              <div key={o.id} className="glass flex items-center justify-between rounded-xl p-3.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">{o.name}</div>
                  <div className="text-xs text-muted">{o.slug} · {o.timezone}</div>
                </div>
                <Badge tone={o.is_demo ? "warning" : "success"}>{o.is_demo ? "Демо" : "Прод"}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <AdminDashboardView d={d} filters={filters} onFilterChange={onFilterChange} />
    </div>
  );
}
