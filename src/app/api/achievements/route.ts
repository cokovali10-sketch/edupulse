import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, insert } from "@/lib/db";
import { isAdmin } from "@/lib/access";
import { CONDITION_TYPES, studentAchievements, evaluateAchievements, achievementProgress, inferAchievementCategory } from "@/lib/gamification";
import { audit } from "@/lib/audit";

const types = CONDITION_TYPES.map((c) => c.type) as [string, ...string[]];
const schema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(500),
  icon: z.string().trim().max(40).optional(),
  rarity: z.enum(["common", "rare", "epic", "legendary"]).optional(),
  category: z.enum(["general", "attendance", "learning", "projects", "progress"]).optional(),
  conditionType: z.enum(types),
  conditionValue: z.coerce.number().int().min(1).max(100000),
  xpReward: z.coerce.number().int().min(0).max(500).optional(),
  isActive: z.boolean().optional(),
});

export const GET = route({ permission: "achievements.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const studentIdParam = Number(url.searchParams.get("studentId")) || null;
  const staff = isAdmin(user);
  const catalog = all<{
    id: number;
    code: string;
    name: string;
    description: string;
    icon: string;
    rarity: string;
    category: string;
    condition_type: string;
    condition_value: number;
    xp_reward: number;
    is_active: number;
    earned_count: number;
  }>(
    `SELECT a.id, a.code, a.name, a.description, a.icon, a.rarity, a.category, a.condition_type, a.condition_value, a.xp_reward, a.is_active,
            (SELECT COUNT(*) FROM student_achievements sa JOIN students s ON s.id = sa.student_id WHERE sa.achievement_id = a.id AND s.org_id = a.org_id) AS earned_count
     FROM achievements a WHERE a.org_id = ? ${staff || url.searchParams.get("all") === "1" ? "" : "AND a.is_active = 1"} ORDER BY a.id`,
    orgId,
  ).map((c) => ({ ...c, category: inferAchievementCategory(c.condition_type, c.category) }));

  // Earned achievements for a concrete student (student → self, parent → own children, staff → any accessible student).
  const { assertStudentAccess, studentOf, childrenOfParent } = await import("@/lib/access");
  let studentId = studentIdParam;
  if (!studentId && user.role === "STUDENT") studentId = studentOf(user.id)?.id ?? null;
  if (!studentId && user.role === "PARENT") {
    const kids = childrenOfParent(user.id);
    if (kids.length === 1) studentId = kids[0].id;
  }
  let earned: ReturnType<typeof studentAchievements> = [];
  let progress: Record<number, { current: number; target: number; percent: number; category: string }> = {};
  if (studentId) {
    const s = assertStudentAccess(user, studentId);
    earned = studentAchievements(studentId);
    progress = achievementProgress(studentId, s.org_id);
  }
  if ((user.role === "ADMIN" || user.role === "SUPER_ADMIN") && !studentId) {
    const recent = all<{ id: number; awarded_at: string; name: string; icon: string; rarity: string; student_name: string; student_id: number }>(
      `SELECT sa.id, sa.awarded_at, a.name, a.icon, a.rarity, u.full_name AS student_name, s.id AS student_id
       FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id JOIN students s ON s.id = sa.student_id JOIN users u ON u.id = s.user_id
       WHERE s.org_id = ? ORDER BY sa.awarded_at DESC, sa.id DESC LIMIT 12`,
      orgId,
    );
    return { catalog, earned: [], progress: {}, recent, conditionTypes: CONDITION_TYPES, totalAwarded: catalog.reduce((s, c) => s + c.earned_count, 0) };
  }
  if (user.role === "TEACHER" && !studentId) {
    const { accessibleStudentIds } = await import("@/lib/access");
    const ids = accessibleStudentIds(user);
    const recent = ids.length
      ? all<{ id: number; awarded_at: string; name: string; icon: string; rarity: string; student_name: string; student_id: number }>(
          `SELECT sa.id, sa.awarded_at, a.name, a.icon, a.rarity, u.full_name AS student_name, s.id AS student_id
           FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id JOIN students s ON s.id = sa.student_id JOIN users u ON u.id = s.user_id
           WHERE s.id IN (${ids.map(() => "?").join(",")}) ORDER BY sa.awarded_at DESC, sa.id DESC LIMIT 12`,
          ...ids,
        )
      : [];
    return { catalog, earned: [], progress: {}, recent, conditionTypes: CONDITION_TYPES, totalAwarded: catalog.reduce((s, c) => s + c.earned_count, 0) };
  }
  return { catalog, earned, progress, studentId, conditionTypes: CONDITION_TYPES };
});

export const POST = route({ permission: "achievements.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(schema, await readJson(req));
  const baseCode = body.name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  let code = baseCode || "ACHIEVEMENT";
  if (get("SELECT 1 AS x FROM achievements WHERE org_id = ? AND code = ?", orgId, code)) {
    code = `${code}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
  const category = inferAchievementCategory(body.conditionType, body.category);
  const id = insert(
    "INSERT INTO achievements (org_id, code, name, description, icon, rarity, category, condition_type, condition_value, xp_reward, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    orgId,
    code,
    body.name,
    body.description,
    body.icon || "award",
    body.rarity ?? "common",
    category,
    body.conditionType,
    body.conditionValue,
    body.xpReward ?? 20,
    body.isActive === false ? 0 : 1,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "achievement.create", entityType: "achievement", entityId: id, meta: { name: body.name }, ip });
  // Re-evaluate active achievements for all students so the new one can be granted right away.
  const students = all<{ id: number }>("SELECT id FROM students WHERE org_id = ?", orgId);
  for (const s of students) evaluateAchievements(s.id, orgId);
  return { id, code };
});
