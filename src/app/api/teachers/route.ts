import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, insert, run, tx } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { isAdmin, teacherOf } from "@/lib/access";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200),
  phone: z.string().trim().max(40).optional().nullable(),
  specialization: z.string().trim().max(200).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  branchId: z.coerce.number().int().positive().optional().nullable(),
});

export const GET = route({ permission: "teachers.view" }, async (_req, { user, orgId }) => {
  if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") throw forbidden();
  const rows = all<{
    id: number;
    user_id: number;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_color: string | null;
    specialization: string | null;
    is_active: number;
    branch: string | null;
    groups: number;
    students: number;
    sessions: number;
  }>(
    `SELECT t.id, t.user_id, u.full_name, u.email, u.phone, u.avatar_color, t.specialization, u.is_active, b.name AS branch,
            (SELECT COUNT(*) FROM groups g WHERE g.teacher_id = t.id AND g.is_active = 1) AS groups,
            (SELECT COUNT(DISTINCT gm.student_id) FROM groups g JOIN group_members gm ON gm.group_id = g.id WHERE g.teacher_id = t.id) AS students,
            (SELECT COUNT(*) FROM sessions s WHERE s.teacher_id = t.id) AS sessions
     FROM teachers t JOIN users u ON u.id = t.user_id LEFT JOIN branches b ON b.id = u.branch_id
     WHERE t.org_id = ? ORDER BY u.full_name COLLATE NOCASE`,
    orgId,
  );
  return { items: rows };
});

export const POST = route({ permission: "teachers.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  if (!orgId) throw badRequest("Не выбран образовательный центр");
  if (get("SELECT 1 AS x FROM users WHERE email = ?", body.email)) throw badRequest("Пользователь с таким email уже существует");
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, orgId)) {
    throw badRequest("Филиал не найден в этом центре");
  }
  const created = tx(() => {
    const userId = insert(
      "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, phone, avatar_color) VALUES (?, ?, ?, ?, ?, 'TEACHER', ?, '#A78BFA')",
      orgId,
      body.branchId ?? null,
      body.email,
      hashPassword(body.password),
      body.fullName,
      body.phone ?? null,
    );
    const teacherId = insert("INSERT INTO teachers (user_id, org_id, specialization, bio) VALUES (?, ?, ?, ?)", userId, orgId, body.specialization ?? null, body.bio ?? null);
    return { userId, teacherId };
  });
  audit({ orgId, actorId: user.id, actorName: user.name, action: "teacher.create", entityType: "teacher", entityId: created.teacherId, meta: { email: body.email }, ip });
  return { id: created.teacherId, userId: created.userId };
});
