import { route, badRequest } from "@/lib/api";
import { get } from "@/lib/db";
import { isAdmin, assertGroupAccess, accessibleStudentIds } from "@/lib/access";
import { leaderboard } from "@/lib/gamification";
import { getOrgSettings } from "@/lib/settings";
import { xpBalance, computeLevelState } from "@/lib/gamification";

/** GET /api/leaderboard?scope=center|group|course&id= — top-N only (no shaming of low performers). */
export const GET = route({ permission: "leaderboard.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const scope = (url.searchParams.get("scope") || "center") as "center" | "group" | "course";
  const id = Number(url.searchParams.get("id")) || undefined;
  if (!["center", "group", "course"].includes(scope)) throw badRequest("Некорректный scope");
  if (scope !== "center" && !id) throw badRequest("Укажите id группы или курса");
  if (scope === "group") assertGroupAccess(user, id!);
  if (scope === "course") {
    const c = get<{ id: number }>("SELECT id FROM courses WHERE id = ? AND org_id = ?", id!, orgId);
    if (!c) throw badRequest("Курс не найден");
  }
  const settings = getOrgSettings(orgId);
  if (!settings.gamification.leaderboardEnabled) return { enabled: false, reason: "disabled", rows: [], me: null };
  const staff = isAdmin(user) || user.role === "TEACHER";
  if (!staff && !settings.gamification.publicLeaderboard) return { enabled: false, reason: "private", rows: [], me: null };
  if (settings.gamification.leaderboardEnabled && user.role === "STUDENT" && scope === "center" && !settings.gamification.publicLeaderboard) {
    return { enabled: false, reason: "private", rows: [], me: null };
  }

  const limit = settings.gamification.leaderboardSize || 10;
  const lb = leaderboard({ orgId, scope, scopeId: id, limit });
  // "me" row: for a student it's their own position (computed over the full ranking, but position only shown to them).
  let me: { rank: number; xp: number; level: number; levelName: string } | null = null;
  if (user.role === "STUDENT") {
    const full = leaderboard({ orgId, scope, scopeId: id, limit: 1000 }).rows;
    const ownIds = accessibleStudentIds(user);
    const mine = full.find((r) => ownIds.includes(r.studentId));
    if (mine) me = { rank: mine.rank, xp: mine.xp, level: mine.level, levelName: mine.levelName };
  }
  return { enabled: lb.enabled, reason: null, rows: lb.rows, me, scope, id: id ?? null, total: user.role === "STUDENT" ? undefined : get<{ c: number }>("SELECT COUNT(*) AS c FROM students WHERE org_id = ?", orgId)?.c ?? 0 };
});
