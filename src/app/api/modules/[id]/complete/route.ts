import { z } from "zod";
import { route, readJson, validate, notFound, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { assertStudentAccess, isAdmin } from "@/lib/access";
import { awardXp, evaluateAchievements } from "@/lib/gamification";
import { audit } from "@/lib/audit";

const schema = z.object({ studentId: z.coerce.number().int().positive() });

/** Teacher (of the student's group) or admin marks a course module as completed for a student. Idempotent. */
export const POST = route<{ id: string }>({ permission: "xp.award" }, async (req, { user, params, orgId, ip }) => {
  const moduleId = Number(params.id);
  const m = get<{ id: number; title: string; xp_reward: number; course_id: number; org_id: number }>(
    "SELECT m.id, m.title, m.xp_reward, m.course_id, c.org_id FROM course_modules m JOIN courses c ON c.id = m.course_id WHERE m.id = ?",
    moduleId,
  );
  if (!m || m.org_id !== orgId) throw notFound("Модуль не найден");
  const { studentId } = validate(schema, await readJson(req));
  const s = assertStudentAccess(user, studentId);
  if (!isAdmin(user) && user.role !== "TEACHER") throw badRequest("Недостаточно прав");
  const existing = get<{ id: number }>("SELECT id FROM module_completions WHERE student_id = ? AND module_id = ?", studentId, moduleId);
  if (existing) throw badRequest("Модуль уже отмечен как завершённый для этого ученика");

  const completionId = run(
    "INSERT INTO module_completions (student_id, module_id, completed_by) VALUES (?, ?, ?)",
    studentId,
    moduleId,
    user.id,
  ).lastInsertRowid;
  const xp = awardXp({
    orgId,
    userId: s.user_id,
    amount: m.xp_reward,
    reason: `Завершен модуль «${m.title}»`,
    sourceType: "module",
    sourceId: String(moduleId),
    createdBy: user.id,
  });
  evaluateAchievements(studentId, orgId);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "module.complete", entityType: "module_completion", entityId: completionId, meta: { studentId, moduleId, xp: m.xp_reward }, ip });
  return { completed: true, xpAwarded: xp.awarded ? m.xp_reward : 0 };
});
