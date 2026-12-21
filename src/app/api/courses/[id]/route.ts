import { z } from "zod";
import { route, readJson, validate, badRequest, notFound, forbidden } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { isAdmin, studentOf } from "@/lib/access";
import { audit } from "@/lib/audit";

function loadCourse(id: number, orgId: number) {
  return get<{ id: number; org_id: number; title: string; description: string | null; level: string; color: string; cover_url: string | null; duration_hours: number | null; is_published: number; created_at: string }>(
    "SELECT * FROM courses WHERE id = ? AND org_id = ?",
    id,
    orgId,
  );
}

export const GET = route<{ id: string }>({ permission: "courses.view" }, async (_req, { user, params, orgId }) => {
  const id = Number(params.id);
  const c = loadCourse(id, orgId);
  if (!c) throw notFound("Курс не найден");
  if (!c.is_published && !isAdmin(user)) throw forbidden("Курс не опубликован");
  const modules = all<{ id: number; title: string; description: string | null; order_index: number; xp_reward: number }>(
    "SELECT id, title, description, order_index, xp_reward FROM course_modules WHERE course_id = ? ORDER BY order_index, id",
    id,
  ).map((m) => ({
    ...m,
    lessons: all<{ id: number; title: string; content: string | null; order_index: number; duration_min: number }>(
      "SELECT id, title, content, order_index, duration_min FROM lessons WHERE module_id = ? ORDER BY order_index, id",
      m.id,
    ),
  }));
  const groups = all<{ id: number; name: string; teacher: string | null; members: number }>(
    `SELECT g.id, g.name, tu.full_name AS teacher, (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM groups g LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
     WHERE g.course_id = ? AND g.is_active = 1 ORDER BY g.name`,
    id,
  );
  const st = user.role === "STUDENT" ? studentOf(user.id) : null;
  const completedIds = st
    ? all<{ module_id: number }>(
        "SELECT mc.module_id FROM module_completions mc JOIN course_modules m ON m.id = mc.module_id WHERE mc.student_id = ? AND m.course_id = ?",
        st.id,
        id,
      ).map((r) => r.module_id)
    : [];
  return { ...c, modules, groups, completedModuleIds: completedIds };
});

const patchSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(3000).nullable().optional(),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  coverUrl: z.string().trim().max(500).nullable().optional(),
  durationHours: z.coerce.number().int().min(1).max(2000).nullable().optional(),
  isPublished: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "courses.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const c = loadCourse(id, orgId);
  if (!c) throw notFound("Курс не найден");
  const body = validate(patchSchema, await readJson(req));
  run(
    `UPDATE courses SET title = ?, description = ?, level = ?, color = ?, cover_url = ?, duration_hours = ?, is_published = ? WHERE id = ?`,
    body.title ?? c.title,
    body.description !== undefined ? body.description : c.description,
    body.level ?? c.level,
    body.color ?? c.color,
    body.coverUrl !== undefined ? body.coverUrl || null : c.cover_url,
    body.durationHours !== undefined ? body.durationHours : c.duration_hours,
    body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : c.is_published,
    id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "course.update", entityType: "course", entityId: id, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "courses.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const c = loadCourse(id, orgId);
  if (!c) throw notFound("Курс не найден");
  const groups = get<{ c: number }>("SELECT COUNT(*) AS c FROM groups WHERE course_id = ? AND is_active = 1", id)?.c ?? 0;
  if (groups > 0) throw badRequest("Нельзя удалить курс, к которому привязаны активные группы. Сначала отвяжите группы.");
  run("DELETE FROM courses WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "course.delete", entityType: "course", entityId: id, meta: { title: c.title }, ip });
  return { deleted: true };
});
