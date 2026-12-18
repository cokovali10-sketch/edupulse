import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, insert, run } from "@/lib/db";
import { isAdmin, teacherOf } from "@/lib/access";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  courseId: z.coerce.number().int().positive().nullable().optional(),
  teacherId: z.coerce.number().int().positive().nullable().optional(),
  branchId: z.coerce.number().int().positive().nullable().optional(),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
});

export const GET = route({ permission: "groups.view" }, async (_req, { user, orgId }) => {
  let rows;
  const base = `SELECT g.id, g.name, g.capacity, g.is_active, g.course_id, g.teacher_id, g.branch_id,
                       c.title AS course, c.color AS course_color, tu.full_name AS teacher, b.name AS branch,
                       (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members,
                       (SELECT MIN(sc.starts_at) FROM schedules sc WHERE sc.group_id = g.id AND sc.starts_at >= ? AND sc.status != 'CANCELLED') AS next_at
                FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
                LEFT JOIN users tu ON tu.id = t.user_id LEFT JOIN branches b ON b.id = g.branch_id`;
  const now = new Date().toISOString();
  if (isAdmin(user)) {
    rows = all(base + " WHERE g.org_id = ? ORDER BY g.is_active DESC, g.name", now, orgId);
  } else if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    rows = t ? all(base + " WHERE g.teacher_id = ? ORDER BY g.is_active DESC, g.name", now, t.id) : [];
  } else if (user.role === "STUDENT") {
    rows = all(
      base + " JOIN group_members gm2 ON gm2.group_id = g.id JOIN students s ON s.id = gm2.student_id WHERE s.user_id = ? ORDER BY g.name",
      now,
      user.id,
    );
  } else {
    rows = all(
      base + ` JOIN group_members gm2 ON gm2.group_id = g.id
               JOIN parent_student_relations r ON r.student_id = gm2.student_id JOIN parents p ON p.id = r.parent_id
               WHERE p.user_id = ? GROUP BY g.id ORDER BY g.name`,
      now,
      user.id,
    );
  }
  return { items: rows };
});

export const POST = route({ permission: "groups.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  if (!orgId) throw badRequest("Не выбран центр");
  if (body.courseId) {
    const c = get<{ id: number; org_id: number }>("SELECT id, org_id FROM courses WHERE id = ?", body.courseId);
    if (!c || c.org_id !== orgId) throw badRequest("Курс не найден в этом центре");
  }
  if (body.teacherId) {
    const t = get<{ id: number; org_id: number }>("SELECT id, org_id FROM teachers WHERE id = ?", body.teacherId);
    if (!t || t.org_id !== orgId) throw badRequest("Преподаватель не найден в этом центре");
  }
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, orgId)) throw badRequest("Филиал не найден");
  const id = insert(
    "INSERT INTO groups (org_id, branch_id, course_id, teacher_id, name, capacity) VALUES (?, ?, ?, ?, ?, ?)",
    orgId,
    body.branchId ?? null,
    body.courseId ?? null,
    body.teacherId ?? null,
    body.name,
    body.capacity ?? 12,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "group.create", entityType: "group", entityId: id, meta: { name: body.name }, ip });
  return { id };
});
