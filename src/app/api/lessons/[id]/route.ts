import { z } from "zod";
import { route, readJson, validate, notFound } from "@/lib/api";
import { get, run } from "@/lib/db";
import { audit } from "@/lib/audit";

function ownedLesson(id: number, orgId: number) {
  return get<{ id: number; module_id: number; title: string; content: string | null; duration_min: number; order_index: number }>(
    `SELECT l.id, l.module_id, l.title, l.content, l.duration_min, l.order_index FROM lessons l
     JOIN course_modules m ON m.id = l.module_id JOIN courses c ON c.id = m.course_id WHERE l.id = ? AND c.org_id = ?`,
    id,
    orgId,
  );
}

const patchSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().max(8000).nullable().optional(),
  durationMin: z.coerce.number().int().min(5).max(480).optional(),
  orderIndex: z.coerce.number().int().min(0).max(1000).optional(),
});

export const PATCH = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const l = ownedLesson(id, orgId);
  if (!l) throw notFound("Урок не найден");
  const b = validate(patchSchema, await readJson(req));
  run(
    "UPDATE lessons SET title = ?, content = ?, duration_min = ?, order_index = ? WHERE id = ?",
    b.title ?? l.title,
    b.content !== undefined ? b.content : l.content,
    b.durationMin ?? l.duration_min,
    b.orderIndex ?? l.order_index,
    id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "lesson.update", entityType: "lesson", entityId: id, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "courses.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const l = ownedLesson(id, orgId);
  if (!l) throw notFound("Урок не найден");
  run("DELETE FROM lessons WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "lesson.delete", entityType: "lesson", entityId: id, meta: { title: l.title }, ip });
  return { deleted: true };
});
