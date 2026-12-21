import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { rolePermissions, ROLE_LABELS } from "@/lib/rbac";
import { get, parseJson } from "@/lib/db";
import { unreadCount } from "@/lib/notifications";
import { getOrgSettings } from "@/lib/settings";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Не авторизован" }, { status: 401 });
  const org = user.orgId
    ? get<{ id: number; name: string; slug: string; timezone: string; is_demo: number; settings: string }>(
        "SELECT id, name, slug, timezone, is_demo, settings FROM organizations WHERE id = ?",
        user.orgId,
      )
    : undefined;
  const student = user.role === "STUDENT" ? get<{ id: number; slug: string | null }>("SELECT s.id, p.slug FROM students s LEFT JOIN portfolios p ON p.student_id = s.id WHERE s.user_id = ?", user.id) : undefined;
  const settings = user.orgId ? getOrgSettings(user.orgId) : null;
  return NextResponse.json({
    ok: true,
    data: {
      user: { ...user, roleLabel: ROLE_LABELS[user.role] },
      org: org ? { id: org.id, name: org.name, slug: org.slug, timezone: org.timezone, isDemo: Boolean(org.is_demo), about: parseJson<{ center?: { about?: string } }>(org.settings, {}).center?.about ?? "" } : null,
      permissions: [...rolePermissions(user.role)],
      unread: unreadCount(user.id),
      studentId: student?.id ?? null,
      portfolioSlug: student?.slug ?? null,
      features: { leaderboardEnabled: settings?.gamification.leaderboardEnabled ?? true, aiEnabled: settings?.ai.enabled ?? true },
    },
  });
}
