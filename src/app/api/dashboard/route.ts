import { route } from "@/lib/api";
import { adminDashboard, teacherDashboard, studentDashboard, parentDashboard, type DashboardFilters, type DashboardPeriod } from "@/lib/dashboard";
import type { SessionUser } from "@/lib/auth";

function parseFilters(req: Request): DashboardFilters {
  const url = new URL(req.url);
  const rawPeriod = url.searchParams.get("period");
  const period: DashboardPeriod = rawPeriod === "week" || rawPeriod === "year" ? rawPeriod : "month";
  const groupId = Number(url.searchParams.get("groupId")) || null;
  const teacherId = Number(url.searchParams.get("teacherId")) || null;
  const branchId = Number(url.searchParams.get("branchId")) || null;
  return { period, groupId, teacherId, branchId };
}

function build(user: SessionUser, filters: DashboardFilters) {
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
    if (!user.orgId) return { role: user.role, ...adminDashboard(0, filters) };
    return { role: user.role, ...adminDashboard(user.orgId, filters) };
  }
  if (user.role === "TEACHER") return { role: user.role, ...teacherDashboard(user, filters) };
  if (user.role === "STUDENT") return { role: user.role, ...studentDashboard(user, filters) };
  return { role: user.role, ...parentDashboard(user, filters) };
}

export const GET = route({ permission: "dashboard.view" }, async (req, { user }) => build(user, parseFilters(req)));
