"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/components/providers";
import Link from "next/link";
import { BarChart3, BookOpen, Bot, CalendarDays, ClipboardCheck, RefreshCw, Send } from "lucide-react";
import { api, errMsg } from "@/lib/client";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { AdminDashboardView, type AdminDashData } from "@/components/dashboard/admin-dashboard";
import { SuperAdminDashboardView } from "@/components/dashboard/super-admin-dashboard";
import { TeacherDashboardView, type TeacherDashData } from "@/components/dashboard/teacher-dashboard";
import { StudentDashboardView, type StudentDashData } from "@/components/dashboard/student-dashboard";
import { ParentDashboardView, type ParentDashData } from "@/components/dashboard/parent-dashboard";

type DashPayload =
  | ({ role: "SUPER_ADMIN" | "ADMIN" } & AdminDashData)
  | ({ role: "TEACHER" } & TeacherDashData)
  | ({ role: "STUDENT" } & StudentDashData)
  | ({ role: "PARENT" } & ParentDashData);

export default function DashboardPage() {
  const [data, setData] = useState<DashPayload | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<{
    period: "week" | "month" | "year";
    branchId: string;
    teacherId: string;
    groupId: string;
  }>({ period: "month", branchId: "", teacherId: "", groupId: "" });

  const load = useCallback(async (f = filters) => {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ period: f.period });
      if (f.branchId) qs.set("branchId", f.branchId);
      if (f.teacherId) qs.set("teacherId", f.teacherId);
      if (f.groupId) qs.set("groupId", f.groupId);
      setData(await api.get<DashPayload>(`/api/dashboard?${qs.toString()}`));
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load(filters);
  }, [load, filters]);

  const { locale } = useI18n();
  const roleTitle =
    data?.role === "TEACHER"
      ? locale === "kz" ? "Оқытушы панелі" : locale === "en" ? "Teacher Workspace" : "Панель преподавателя"
      : data?.role === "STUDENT"
        ? locale === "kz" ? "Оқушының жеке кабинеті" : locale === "en" ? "Student Learning Universe" : "Личный кабинет ученика"
        : data?.role === "PARENT"
          ? locale === "kz" ? "Ата-ана кабинеті" : locale === "en" ? "Parent Intelligence Center" : "Кабинет родителя"
          : locale === "kz" ? "Оқу орталығының аналитикасы" : locale === "en" ? "Learning Center Analytics" : "Аналитика образовательного центра";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={locale === "kz" ? "Шолу" : locale === "en" ? "Overview" : "Обзор"}
        title={roleTitle}
        sub={
          locale === "kz"
            ? "Нақты уақыттағы өзекті көрсеткіштер, сабақ кестесі және аналитика."
            : locale === "en"
            ? "Live metrics, schedule, and analytics directly from the database."
            : "Актуальные показатели, расписание и аналитика из базы данных в реальном времени."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void load(filters)}
            >
              {locale === "kz" ? "Жаңарту" : locale === "en" ? "Refresh" : "Обновить"}
            </Button>
            <Link href="/schedule">
              <Button variant="secondary" size="sm" icon={<CalendarDays className="h-3.5 w-3.5" />}>
                {locale === "kz" ? "Кесте" : locale === "en" ? "Schedule" : "Расписание"}
              </Button>
            </Link>
            {(data?.role === "ADMIN" || data?.role === "SUPER_ADMIN" || data?.role === "TEACHER") && (
              <Link href="/attendance">
                <Button variant="secondary" size="sm" icon={<ClipboardCheck className="h-3.5 w-3.5" />}>
                  {locale === "kz" ? "Қатысу" : locale === "en" ? "Attendance" : "Журнал"}
                </Button>
              </Link>
            )}
            {(data?.role === "ADMIN" || data?.role === "SUPER_ADMIN") && (
              <Link href="/reports">
                <Button variant="secondary" size="sm" icon={<BarChart3 className="h-3.5 w-3.5" />}>
                  {locale === "kz" ? "Есептер" : locale === "en" ? "Reports" : "Отчёты"}
                </Button>
              </Link>
            )}
            <Link href="/assignments">
              <Button variant="secondary" size="sm" icon={<BookOpen className="h-3.5 w-3.5" />}>
                {locale === "kz" ? "Тапсырмалар" : locale === "en" ? "Assignments" : "Задания"}
              </Button>
            </Link>
            <Link href="/ai">
              <Button variant="primary" size="sm" icon={<Bot className="h-3.5 w-3.5" />}>
                {locale === "kz" ? "AI-көмекші" : locale === "en" ? "AI Mentor" : "AI-помощник"}
              </Button>
            </Link>
            <Link href="/telegram">
              <Button variant="ghost" size="sm" icon={<Send className="h-3.5 w-3.5" />}>Telegram</Button>
            </Link>
          </div>
        }
      />

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : err ? (
        <ErrorState message={err} onRetry={() => void load(filters)} />
      ) : data ? (
        data.role === "SUPER_ADMIN" ? (
          <SuperAdminDashboardView
            d={data}
            filters={filters}
            onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
          />
        ) : data.role === "ADMIN" ? (
          <AdminDashboardView
            d={data}
            filters={filters}
            onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
          />
        ) : data.role === "TEACHER" ? (
          <TeacherDashboardView
            d={data}
            filters={{ period: filters.period, groupId: filters.groupId }}
            onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
          />
        ) : data.role === "STUDENT" ? (
          <StudentDashboardView
            d={data}
            period={filters.period}
            onPeriodChange={(period) => setFilters((prev) => ({ ...prev, period }))}
          />
        ) : data.role === "PARENT" ? (
          <ParentDashboardView d={data} />
        ) : null
      ) : null}
    </div>
  );
}
