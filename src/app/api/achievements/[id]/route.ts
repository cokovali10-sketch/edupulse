import { z } from "zod";
import { route, readJson, validate, notFound, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { CONDITION_TYPES } from "@/lib/gamification";
import { audit } from "@/lib/audit";

const types = CONDITION_TYPES.map((c) => c.type) as [string, ...string[]];
const patchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(2).max(500).optional(),
  icon: z.string().trim().max(40).optional(),
  rarity: z.enum(["common", "rare", "epic", "legendary"]).optional(),
  category: z.enum(["general", "attendance", "learning", "projects", "progress"]).optional(),
  conditionType: z.enum(types).optional(),
  conditionValue: z.coerce.number().int().min(1).max(100000).optional(),
  xpReward: z.coerce.number().int().min(0).max(500).optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "achievements.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const a = get<{ id: number; name: string; description: string; icon: string; rarity: string; category: string; condition_type: string; condition_value: number; xp_reward: number; is_active: number }>(
    "SELECT id, name, description, icon, rarity, category, condition_type, condition_value, xp_reward, is_active FROM achievements WHERE id = ? AND org_id = ?",
    id,
    orgId,
  );
  if (!a) throw notFound("Достижение не найдено");
  const b = validate(patchSchema, await readJson(req));
  run(
    "UPDATE achievements SET name = ?, description = ?, icon = ?, rarity = ?, category = ?, condition_type = ?, condition_value = ?, xp_reward = ?, is_active = ? WHERE id = ?",
    b.name ?? a.name,
    b.description ?? a.description,
    b.icon ?? a.icon,
    b.rarity ?? a.rarity,
    b.category ?? a.category,
    b.conditionType ?? a.condition_type,
    b.conditionValue ?? a.condition_value,
    b.xpReward ?? a.xp_reward,
    b.isActive !== undefined ? (b.isActive ? 1 : 0) : a.is_active,
    id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "achievement.update", entityType: "achievement", entityId: id, meta: { fields: Object.keys(b) }, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "achievements.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const a = get<{ id: number; name: string }>("SELECT id, name FROM achievements WHERE id = ? AND org_id = ?", id, orgId);
  if (!a) throw notFound("Достижение не найдено");
  const awarded = get<{ c: number }>("SELECT COUNT(*) AS c FROM student_achievements WHERE achievement_id = ?", id)?.c ?? 0;
  if (awarded > 0) throw badRequest("Достижение уже выдано ученикам — отключите его вместо удаления, чтобы сохранить историю");
  run("DELETE FROM achievements WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "achievement.delete", entityType: "achievement", entityId: id, meta: { name: a.name }, ip });
  return { deleted: true };
});
