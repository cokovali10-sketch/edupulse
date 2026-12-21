import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, insert } from "@/lib/db";
import { isAdmin } from "@/lib/access";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  coverUrl: z.string().trim().max(500).optional().nullable(),
  durationHours: z.coerce.number().int().min(1).max(2000).optional().nullable(),
  isPublished: z.boolean().optional(),
});

export const GET = route({ permission: "courses.view" }, async (_req, { user, orgId }) => {
  const staff = isAdmin(user);
  const rows = all<{ id: number; title: string; description: string | null; level: string; color: string; cover_url: string | null; duration_hours: number | null; is_published: number; modules: number; lessons: number; groups: number; students: number }>(
    `SELECT c.id, c.title, c.description, c.level, c.color, c.cover_url, c.duration_hours, c.is_published,
            (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS modules,
            (SELECT COUNT(*) FROM lessons l JOIN course_modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lessons,
            (SELECT COUNT(*) FROM groups g WHERE g.course_id = c.id AND g.is_active = 1) AS groups,
            (SELECT COUNT(DISTINCT gm.student_id) FROM groups g JOIN group_members gm ON gm.group_id = g.id WHERE g.course_id = c.id) AS students
     FROM courses c WHERE c.org_id = ? ${staff ? "" : "AND c.is_published = 1"} ORDER BY c.title COLLATE NOCASE`,
    orgId,
  );
  return { items: rows };
});

export const POST = route({ permission: "courses.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  if (!orgId) throw badRequest("Не выбран центр");
  const id = insert(
    "INSERT INTO courses (org_id, title, description, level, color, cover_url, duration_hours, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    orgId,
    body.title,
    body.description ?? null,
    body.level ?? "Beginner",
    body.color ?? "#8B5CF6",
    body.coverUrl || null,
    body.durationHours ?? null,
    body.isPublished === false ? 0 : 1,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "course.create", entityType: "course", entityId: id, meta: { title: body.title }, ip });
  return { id };
});
