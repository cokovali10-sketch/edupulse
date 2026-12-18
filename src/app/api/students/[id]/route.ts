import { z } from "zod";
import { route, readJson, validate, notFound, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { assertStudentAccess } from "@/lib/access";
import { computeLevelState, getStudentStats, studentAchievements } from "@/lib/gamification";
import { audit } from "@/lib/audit";
import { attendanceRowsForStudent } from "@/lib/queries";

export const GET = route<{ id: string }>({ permission: "students.view" }, async (_req, { user, params }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const orgId = s.org_id;
  const userRow = get<{
    id: number;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_color: string | null;
    is_active: number;
    branch_id: number | null;
    last_login_at: string | null;
    created_at: string;
  }>("SELECT id, full_name, email, phone, avatar_color, is_active, branch_id, last_login_at, created_at FROM users WHERE id = ?", s.user_id);
  if (!userRow) throw notFound("Пользователь не найден");
  const student = get<{ id: number; grade: string | null; birth_date: string | null; notes: string | null; created_at: string }>(
    "SELECT id, grade, birth_date, notes, created_at FROM students WHERE id = ?",
    studentId,
  );
  const level = computeLevelState(s.user_id, orgId);
  const stats = getStudentStats(studentId, orgId);
  const groups = all<{ id: number; name: string; course: string | null; teacher: string | null; color: string | null }>(
    `SELECT g.id, g.name, c.title AS course, tu.full_name AS teacher, c.color FROM group_members gm JOIN groups g ON g.id = gm.group_id
     LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
     WHERE gm.student_id = ? ORDER BY g.name`,
    studentId,
  );
  const parents = all<{ relation_id: number; parent_id: number; full_name: string; email: string; phone: string | null; relation: string }>(
    `SELECT r.id AS relation_id, p.id AS parent_id, u.full_name, u.email, u.phone, r.relation
     FROM parent_student_relations r JOIN parents p ON p.id = r.parent_id JOIN users u ON u.id = p.user_id
     WHERE r.student_id = ? ORDER BY u.full_name`,
    studentId,
  );
  const achievements = studentAchievements(studentId);
  const attendance = attendanceRowsForStudent(studentId, 40);
  const xpHistory = all<{ id: number; amount: number; reason: string; source_type: string; created_at: string; revoked_at: string | null; compensates_id: number | null }>(
    "SELECT id, amount, reason, source_type, created_at, revoked_at, compensates_id FROM xp_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30",
    s.user_id,
  );
  const portfolio = get<{ id: number; slug: string; headline: string | null; bio: string | null; is_public: number }>(
    "SELECT id, slug, headline, bio, is_public FROM portfolios WHERE student_id = ?",
    studentId,
  );
  const projects = portfolio
    ? all<{ id: number; title: string; description: string | null; category: string | null; github_url: string | null; demo_url: string | null; technologies: string | null; status: string; is_visible: number; created_at: string; course: string | null }>(
        `SELECT pp.id, pp.title, pp.description, pp.category, pp.github_url, pp.demo_url, pp.technologies, pp.status, pp.is_visible, pp.created_at, c.title AS course
         FROM portfolio_projects pp LEFT JOIN courses c ON c.id = pp.course_id WHERE pp.portfolio_id = ? ORDER BY pp.created_at DESC`,
        portfolio.id,
      )
    : [];
  const moduleCompletions = all<{ module_id: number; title: string; course: string; completed_at: string }>(
    `SELECT mc.module_id, m.title, c.title AS course, mc.completed_at FROM module_completions mc JOIN course_modules m ON m.id = mc.module_id
     JOIN courses c ON c.id = m.course_id WHERE mc.student_id = ? ORDER BY mc.completed_at DESC`,
    studentId,
  );
  const branch = userRow.branch_id ? get<{ name: string }>("SELECT name FROM branches WHERE id = ?", userRow.branch_id)?.name ?? null : null;

  return {
    id: studentId,
    userId: s.user_id,
    fullName: userRow.full_name,
    email: userRow.email,
    phone: userRow.phone,
    avatarColor: userRow.avatar_color,
    isActive: Boolean(userRow.is_active),
    branch,
    lastLoginAt: userRow.last_login_at,
    createdAt: userRow.created_at,
    grade: student?.grade ?? null,
    birthDate: student?.birth_date ?? null,
    notes: student?.notes ?? null,
    level,
    stats,
    groups,
    parents,
    achievements,
    attendance,
    xpHistory,
    portfolio: portfolio ? { ...portfolio, projects } : null,
    moduleCompletions,
  };
});

const patchSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  grade: z.string().trim().max(40).nullable().optional(),
  birthDate: z.string().trim().max(20).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const body = validate(patchSchema, await readJson(req));
  if (body.email) {
    const clash = get<{ id: number }>("SELECT id FROM users WHERE email = ? AND id != ?", body.email, s.user_id);
    if (clash) throw badRequest("Этот email уже используется другим пользователем");
  }
  if (body.fullName !== undefined) run("UPDATE users SET full_name = ? WHERE id = ?", body.fullName, s.user_id);
  if (body.email !== undefined) run("UPDATE users SET email = ? WHERE id = ?", body.email, s.user_id);
  if (body.phone !== undefined) run("UPDATE users SET phone = ? WHERE id = ?", body.phone, s.user_id);
  if (body.isActive !== undefined) run("UPDATE users SET is_active = ? WHERE id = ?", body.isActive ? 1 : 0, s.user_id);
  if (body.grade !== undefined) run("UPDATE students SET grade = ? WHERE id = ?", body.grade, studentId);
  if (body.birthDate !== undefined) run("UPDATE students SET birth_date = ? WHERE id = ?", body.birthDate, studentId);
  if (body.notes !== undefined) run("UPDATE students SET notes = ? WHERE id = ?", body.notes, studentId);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: body.isActive === false ? "student.archive" : "student.update", entityType: "student", entityId: studentId, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});

/** Soft delete: archives the student (keeps history, XP ledger and audit trail intact). */
export const DELETE = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  run("UPDATE users SET is_active = 0 WHERE id = ?", s.user_id);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "student.archive", entityType: "student", entityId: studentId, ip });
  return { archived: true };
});
