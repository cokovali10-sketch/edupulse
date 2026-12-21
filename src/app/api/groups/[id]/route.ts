import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { assertGroupAccess, isAdmin, teacherOf } from "@/lib/access";
import { getLevels } from "@/lib/settings";
import { audit } from "@/lib/audit";

export const GET = route<{ id: string }>({ permission: "groups.view" }, async (_req, { user, params }) => {
  const groupId = Number(params.id);
  const g = assertGroupAccess(user, groupId);
  const meta = get<{ course: string | null; course_color: string | null; teacher: string | null; teacher_id: number | null; branch: string | null }>(
    `SELECT c.title AS course, c.color AS course_color, tu.full_name AS teacher, g.teacher_id, b.name AS branch
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
     LEFT JOIN users tu ON tu.id = t.user_id LEFT JOIN branches b ON b.id = g.branch_id WHERE g.id = ?`,
    groupId,
  );
  const levels = getLevels(g.org_id);
  const memberRows = all<{ id: number; user_id: number; full_name: string; email: string; avatar_color: string | null; grade: string | null; joined_at: string; xp: number; total: number; ok: number }>(
    `SELECT s.id, s.user_id, u.full_name, u.email, u.avatar_color, s.grade, gm.joined_at,
            COALESCE((SELECT SUM(x.amount) FROM xp_transactions x WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.compensates_id IS NULL), 0) AS xp,
            (SELECT COUNT(*) FROM attendance a JOIN sessions ss ON ss.id = a.session_id WHERE a.student_id = s.id AND ss.group_id = ?) AS total,
            (SELECT COUNT(*) FROM attendance a JOIN sessions ss ON ss.id = a.session_id WHERE a.student_id = s.id AND ss.group_id = ? AND a.status IN ('PRESENT','LATE')) AS ok
     FROM group_members gm JOIN students s ON s.id = gm.student_id JOIN users u ON u.id = s.user_id
     WHERE gm.group_id = ? ORDER BY u.full_name COLLATE NOCASE`,
    groupId,
    groupId,
    groupId,
  );
  const members = memberRows.map((m) => {
    let lv = levels[0] ?? { level: 1, name: "Новичок", xp_required: 0 };
    for (const l of levels) if (Number(m.xp) >= l.xp_required) lv = l;
    return {
      studentId: m.id,
      userId: m.user_id,
      fullName: m.full_name,
      email: m.email,
      avatarColor: m.avatar_color,
      grade: m.grade,
      joinedAt: m.joined_at,
      xp: Number(m.xp),
      level: lv.level,
      levelName: lv.name,
      attendanceRate: m.total ? Math.round((m.ok / m.total) * 100) : 0,
      attended: m.ok,
      sessions: m.total,
    };
  });
  const sessions = all<{ id: number; starts_at: string; ends_at: string; topic: string | null; status: string; session_id: number | null; marked: number; present: number }>(
    `SELECT sc.id, sc.starts_at, sc.ends_at, sc.room, sc.status, s.topic, s.id AS session_id,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS marked,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status IN ('PRESENT','LATE')) AS present
     FROM schedules sc LEFT JOIN sessions s ON s.schedule_id = sc.id WHERE sc.group_id = ? ORDER BY sc.starts_at DESC LIMIT 12`,
    groupId,
  );
  const ownerTeacher = user.role === "TEACHER" ? teacherOf(user.id)?.id === g.teacher_id : false;
  const staff = isAdmin(user) || ownerTeacher;
  const upcoming = all<{ id: number; starts_at: string; ends_at: string; room: string | null; status: string; topic: string | null }>(
    `SELECT sc.id, sc.starts_at, sc.ends_at, sc.room, sc.status, s.topic FROM schedules sc LEFT JOIN sessions s ON s.schedule_id = sc.id
     WHERE sc.group_id = ? AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 5`,
    groupId,
    new Date().toISOString(),
  );
  const avgXp = members.length ? Math.round(members.reduce((a, m) => a + m.xp, 0) / members.length) : 0;
  const avgAtt = members.length ? Math.round(members.reduce((a, m) => a + m.attendanceRate, 0) / members.length) : 0;
  return {
    id: g.id,
    name: g.name,
    capacity: g.capacity,
    isActive: Boolean(g.is_active),
    courseId: g.course_id,
    teacherId: g.teacher_id,
    branchId: g.branch_id,
    course: meta?.course ?? null,
    courseColor: meta?.course_color ?? null,
    teacher: meta?.teacher ?? null,
    branch: meta?.branch ?? null,
    canManage: isAdmin(user),
    isOwnerTeacher: ownerTeacher,
    membersCount: members.length,
    members: staff ? members : [],
    upcoming,
    recentSessions: sessions,
    stats: { avgXp, avgAttendance: avgAtt, sessionsHeld: sessions.filter((s) => s.session_id).length, members: members.length },
  };
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  courseId: z.coerce.number().int().positive().nullable().optional(),
  teacherId: z.coerce.number().int().positive().nullable().optional(),
  branchId: z.coerce.number().int().positive().nullable().optional(),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "groups.manage" }, async (req, { user, params, ip }) => {
  const groupId = Number(params.id);
  const g = assertGroupAccess(user, groupId);
  const body = validate(patchSchema, await readJson(req));
  if (body.courseId) {
    const c = get<{ org_id: number }>("SELECT org_id FROM courses WHERE id = ?", body.courseId);
    if (!c || c.org_id !== g.org_id) throw badRequest("Курс не найден в этом центре");
  }
  if (body.teacherId) {
    const t = get<{ org_id: number }>("SELECT org_id FROM teachers WHERE id = ?", body.teacherId);
    if (!t || t.org_id !== g.org_id) throw badRequest("Преподаватель не найден в этом центре");
  }
  if (body.branchId) {
    const b = get<{ org_id: number }>("SELECT org_id FROM branches WHERE id = ?", body.branchId);
    if (!b || b.org_id !== g.org_id) throw badRequest("Филиал не найден в этом центре");
  }
  if (body.capacity !== undefined) {
    const c = get<{ c: number }>("SELECT COUNT(*) AS c FROM group_members WHERE group_id = ?", groupId)?.c ?? 0;
    if (body.capacity < c) throw badRequest(`Вместимость не может быть меньше числа учеников (${c})`);
  }
  const fields: string[] = [];
  const params_: (string | number | null)[] = [];
  const map: Record<string, string> = { name: "name", courseId: "course_id", teacherId: "teacher_id", branchId: "branch_id", capacity: "capacity", isActive: "is_active" };
  for (const [k, col] of Object.entries(map)) {
    const v = (body as Record<string, unknown>)[k];
    if (v !== undefined) {
      fields.push(`${col} = ?`);
      params_.push(typeof v === "boolean" ? (v ? 1 : 0) : (v as number | string | null));
    }
  }
  if (fields.length) {
    run(`UPDATE groups SET ${fields.join(", ")} WHERE id = ?`, ...params_, groupId);
    const now = new Date().toISOString();
    if (body.isActive === false) run("UPDATE schedules SET status = 'CANCELLED', updated_at = ? WHERE group_id = ? AND starts_at >= ? AND status = 'PLANNED'", now, groupId, now);
    if (body.teacherId !== undefined) run("UPDATE schedules SET teacher_id = ?, updated_at = ? WHERE group_id = ? AND starts_at >= ? AND status = 'PLANNED'", body.teacherId, now, groupId, now);
    audit({ orgId: g.org_id, actorId: user.id, actorName: user.name, action: "group.update", entityType: "group", entityId: groupId, meta: { fields: Object.keys(body) }, ip });
  }
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "groups.manage" }, async (req, { user, params, ip }) => {
  const groupId = Number(params.id);
  const g = assertGroupAccess(user, groupId);
  run("UPDATE groups SET is_active = 0 WHERE id = ?", groupId);
  const now = new Date().toISOString();
  run("UPDATE schedules SET status = 'CANCELLED', updated_at = ? WHERE group_id = ? AND starts_at >= ? AND status = 'PLANNED'", now, groupId, now);
  audit({ orgId: g.org_id, actorId: user.id, actorName: user.name, action: "group.archive", entityType: "group", entityId: groupId, ip });
  return { archived: true };
});
