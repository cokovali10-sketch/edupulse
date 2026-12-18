import { z } from "zod";
import { route, readJson, validate, notFound } from "@/lib/api";
import { get, insert } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().max(8000).optional().nullable(),
  durationMin: z.coerce.number().int().min(5).max(480).optional(),
});

export const POST = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const moduleId = Number(params.id);
  const m = get<{ id: number; course_id: number }>(
    "SELECT m.id, m.course_id FROM course_modules m JOIN courses c ON c.id = m.course_id WHERE m.id = ? AND c.org_id = ?",
    moduleId,
    orgId,
  );
  if (!m) throw notFound("Модуль не найден");
  const body = validate(schema, await readJson(req));
  const next = (get<{ n: number | null }>("SELECT MAX(order_index) AS n FROM lessons WHERE module_id = ?", moduleId)?.n ?? -1) + 1;
  const id = insert("INSERT INTO lessons (module_id, title, content, order_index, duration_min) VALUES (?, ?, ?, ?, ?)", moduleId, body.title, body.content ?? null, next, body.durationMin ?? 45);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "lesson.create", entityType: "lesson", entityId: id, meta: { moduleId, title: body.title }, ip });
  return { id };
});
