import { route } from "@/lib/api";
import type { SessionUser } from "@/lib/auth";
import { adminDashboard, teacherDashboard, studentDashboard, parentDashboard } from "@/lib/dashboard";

function build(user: SessionUser) {
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
    if (!user.orgId) return { role: user.role, ...adminDashboard(0) };
    return { role: user.role, ...adminDashboard(user.orgId) };
  }
  if (user.role === "TEACHER") return { role: user.role, ...teacherDashboard(user) };
  if (user.role === "STUDENT") return { role: user.role, ...studentDashboard(user) };
  return { role: user.role, ...parentDashboard(user) };
}

export const GET = route({ permission: "dashboard.view" }, async (_req, { user }) => build(user));
