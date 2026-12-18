import { z } from "zod";
import { route, readJson, validate, notFound, badRequest } from "@/lib/api";
import { get, insert, run } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  xpReward: z.coerce.number().int().min(0).max(1000).optional(),
});

export const POST = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const courseId = Number(params.id);
  const c = get<{ id: number }>("SELECT id FROM courses WHERE id = ? AND org_id = ?", courseId, orgId);
  if (!c) throw notFound("Курс не найден");
  const body = validate(schema, await readJson(req));
  const next = (get<{ n: number | null }>("SELECT MAX(order_index) AS n FROM course_modules WHERE course_id = ?", courseId)?.n ?? -1) + 1;
  const id = insert("INSERT INTO course_modules (course_id, title, description, order_index, xp_reward) VALUES (?, ?, ?, ?, ?)", courseId, body.title, body.description ?? null, next, body.xpReward ?? 50);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "module.create", entityType: "course_module", entityId: id, meta: { courseId, title: body.title }, ip });
  return { id };
});

export const PATCH = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const courseId = Number(params.id);
  if (!get("SELECT 1 AS x FROM courses WHERE id = ? AND org_id = ?", courseId, orgId)) throw notFound("Курс не найден");
  const body = validate(z.object({ order: z.array(z.coerce.number().int()).min(1).max(200) }), await readJson(req));
  body.order.forEach((moduleId, idx) => {
    run("UPDATE course_modules SET order_index = ? WHERE id = ? AND course_id = ?", idx, moduleId, courseId);
  });
  audit({ orgId, actorId: user.id, actorName: user.name, action: "module.reorder", entityType: "course", entityId: courseId, ip });
  return { reordered: true };
});
