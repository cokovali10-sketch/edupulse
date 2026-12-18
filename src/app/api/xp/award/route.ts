import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { assertStudentAccess, isAdmin } from "@/lib/access";
import { awardXp, evaluateAchievements } from "@/lib/gamification";
import { audit } from "@/lib/audit";

const schema = z.object({
  studentId: z.coerce.number().int().positive(),
  amount: z.coerce.number().int().min(1, "Минимум 1 XP").max(500, "Максимум 500 XP за одно начисление"),
  reason: z.string().trim().min(3, "Укажите причину").max(300),
});

/** Manual XP award by a teacher (only for students of their groups) or an admin. */
export const POST = route({ permission: "xp.award" }, async (req, { user, ip }) => {
  const body = validate(schema, await readJson(req));
  const s = assertStudentAccess(user, body.studentId);
  if (!isAdmin(user) && user.role !== "TEACHER") throw badRequest("Недостаточно прав для начисления XP");
  const res = awardXp({
    orgId: s.org_id,
    userId: s.user_id,
    amount: body.amount,
    reason: body.reason,
    sourceType: "manual",
    sourceId: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    createdBy: user.id,
  });
  const newAchievements = evaluateAchievements(s.id, s.org_id);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "xp.award", entityType: "student", entityId: s.id, meta: { amount: body.amount, reason: body.reason, txId: res.txId }, ip });
  return { ...res, newAchievements };
});
