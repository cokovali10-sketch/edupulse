import { z } from "zod";
import { route, readJson, validate, notFound } from "@/lib/api";
import { get, run } from "@/lib/db";
import { audit } from "@/lib/audit";

function ownedModule(id: number, orgId: number) {
  return get<{ id: number; course_id: number; title: string; description: string | null; xp_reward: number; order_index: number }>(
    `SELECT m.id, m.course_id, m.title, m.description, m.xp_reward, m.order_index FROM course_modules m JOIN courses c ON c.id = m.course_id
     WHERE m.id = ? AND c.org_id = ?`,
    id,
    orgId,
  );
}

const patchSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  xpReward: z.coerce.number().int().min(0).max(1000).optional(),
  orderIndex: z.coerce.number().int().min(0).max(1000).optional(),
});

export const PATCH = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const m = ownedModule(id, orgId);
  if (!m) throw notFound("Модуль не найден");
  const b = validate(patchSchema, await readJson(req));
  run(
    "UPDATE course_modules SET title = ?, description = ?, xp_reward = ?, order_index = ? WHERE id = ?",
    b.title ?? m.title,
    b.description !== undefined ? b.description : m.description,
    b.xpReward ?? m.xp_reward,
    b.orderIndex ?? m.order_index,
    id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "module.update", entityType: "course_module", entityId: id, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "courses.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const m = ownedModule(id, orgId);
  if (!m) throw notFound("Модуль не найден");
  run("DELETE FROM course_modules WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "module.delete", entityType: "course_module", entityId: id, meta: { title: m.title }, ip });
  return { deleted: true };
});
