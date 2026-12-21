import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { assertTeacherAccess } from "@/lib/access";
import { audit } from "@/lib/audit";

export const GET = route<{ id: string }>({ permission: "teachers.view" }, async (_req, { user, params }) => {
  const teacherId = Number(params.id);
  const t = assertTeacherAccess(user, teacherId);
  const info = get<{ full_name: string; email: string; phone: string | null; avatar_color: string | null; is_active: number; specialization: string | null; bio: string | null; branch: string | null }>(
    `SELECT u.full_name, u.email, u.phone, u.avatar_color, u.is_active, t.specialization, t.bio, b.name AS branch
     FROM teachers t JOIN users u ON u.id = t.user_id LEFT JOIN branches b ON b.id = u.branch_id WHERE t.id = ?`,
    teacherId,
  );
  const groups = all<{ id: number; name: string; course: string | null; members: number; capacity: number; is_active: number }>(
    `SELECT g.id, g.name, c.title AS course, g.capacity, g.is_active, (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id WHERE g.teacher_id = ? ORDER BY g.name`,
    teacherId,
  );
  const upcoming = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string }>(
    `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name FROM schedules sc JOIN groups g ON g.id = sc.group_id
     WHERE sc.teacher_id = ? AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 8`,
    teacherId,
    new Date().toISOString(),
  );
  const recent = all<{ id: number; starts_at: string; topic: string | null; group_name: string; status: string; marked: number; present: number }>(
    `SELECT s.id, s.starts_at, s.topic, g.name AS group_name, s.status,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS marked,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status IN ('PRESENT','LATE')) AS present
     FROM sessions s JOIN groups g ON g.id = s.group_id WHERE s.teacher_id = ? ORDER BY s.starts_at DESC LIMIT 10`,
    teacherId,
  );
  const stats = {
    groups: groups.filter((g) => g.is_active).length,
    students: get<{ c: number }>(`SELECT COUNT(DISTINCT gm.student_id) AS c FROM groups g JOIN group_members gm ON gm.group_id = g.id WHERE g.teacher_id = ?`, teacherId)?.c ?? 0,
    sessions: get<{ c: number }>("SELECT COUNT(*) AS c FROM sessions WHERE teacher_id = ?", teacherId)?.c ?? 0,
    attendanceRate: (() => {
      const r = get<{ total: number; ok: number }>(
        `SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN a.status IN ('PRESENT','LATE','EXCUSED') THEN 1 ELSE 0 END), 0) AS ok
         FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.teacher_id = ?`,
        teacherId,
      );
      return r && r.total ? Math.round((r.ok / r.total) * 100) : 0;
    })(),
    pendingReviews: get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id JOIN groups g ON g.id = a.group_id
       WHERE g.teacher_id = ? AND sub.status = 'SUBMITTED'`,
      teacherId,
    )?.c ?? 0,
  };
  return { id: teacherId, userId: t.user_id, ...info, stats, groups, upcoming, recent };
});

const patchSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  specialization: z.string().trim().max(200).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
  branchId: z.coerce.number().int().positive().nullable().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "teachers.manage" }, async (req, { user, params, ip }) => {
  const teacherId = Number(params.id);
  const t = assertTeacherAccess(user, teacherId);
  const body = validate(patchSchema, await readJson(req));
  if (body.email) {
    const clash = get<{ id: number }>("SELECT id FROM users WHERE email = ? AND id != ?", body.email, t.user_id);
    if (clash) throw badRequest("Этот email уже используется другим пользователем");
  }
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, t.org_id)) {
    throw badRequest("Филиал не найден в этом центре");
  }
  if (body.fullName !== undefined) run("UPDATE users SET full_name = ? WHERE id = ?", body.fullName, t.user_id);
  if (body.email !== undefined) run("UPDATE users SET email = ? WHERE id = ?", body.email, t.user_id);
  if (body.phone !== undefined) run("UPDATE users SET phone = ? WHERE id = ?", body.phone, t.user_id);
  if (body.isActive !== undefined) run("UPDATE users SET is_active = ? WHERE id = ?", body.isActive ? 1 : 0, t.user_id);
  if (body.branchId !== undefined) run("UPDATE users SET branch_id = ? WHERE id = ?", body.branchId, t.user_id);
  if (body.specialization !== undefined) run("UPDATE teachers SET specialization = ? WHERE id = ?", body.specialization, teacherId);
  if (body.bio !== undefined) run("UPDATE teachers SET bio = ? WHERE id = ?", body.bio, teacherId);
  audit({ orgId: t.org_id, actorId: user.id, actorName: user.name, action: "teacher.update", entityType: "teacher", entityId: teacherId, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "teachers.manage" }, async (req, { user, params, ip }) => {
  const teacherId = Number(params.id);
  const t = assertTeacherAccess(user, teacherId);
  if (t.user_id === user.id) throw badRequest("Нельзя архивировать самого себя");
  run("UPDATE users SET is_active = 0 WHERE id = ?", t.user_id);
  run("UPDATE groups SET teacher_id = NULL WHERE teacher_id = ?", teacherId);
  audit({ orgId: t.org_id, actorId: user.id, actorName: user.name, action: "teacher.archive", entityType: "teacher", entityId: teacherId, ip });
  return { archived: true };
});
