import { all, get } from "./db";
import { forbidden, notFound } from "./api";
import type { SessionUser } from "./auth";

/**
 * Data-scoping helpers. Every API route and AI tool MUST use these to make sure
 * a user only touches records that belong to their organisation and role scope.
 */

export interface TeacherRow {
  id: number;
  user_id: number;
  org_id: number;
}
export interface StudentRow {
  id: number;
  user_id: number;
  org_id: number;
  full_name?: string;
  email?: string;
}

export function isAdmin(user: SessionUser): boolean {
  return user.role === "SUPER_ADMIN" || user.role === "ADMIN";
}

export function teacherOf(userId: number): TeacherRow | undefined {
  return get<TeacherRow>("SELECT id, user_id, org_id FROM teachers WHERE user_id = ?", userId);
}

export function studentOf(userId: number): StudentRow | undefined {
  return get<StudentRow>(
    `SELECT s.id, s.user_id, s.org_id, u.full_name, u.email
     FROM students s JOIN users u ON u.id = s.user_id WHERE s.user_id = ?`,
    userId,
  );
}

export function parentOf(userId: number): { id: number; org_id: number } | undefined {
  return get<{ id: number; org_id: number }>("SELECT id, org_id FROM parents WHERE user_id = ?", userId);
}

export function childrenOfParent(userId: number): StudentRow[] {
  return all<StudentRow>(
    `SELECT s.id, s.user_id, s.org_id, u.full_name, u.email
     FROM parent_student_relations r
     JOIN parents p ON p.id = r.parent_id
     JOIN students s ON s.id = r.student_id
     JOIN users u ON u.id = s.user_id
     WHERE p.user_id = ? ORDER BY u.full_name`,
    userId,
  );
}

/** Group ids a teacher is allowed to work with. */
export function teacherGroupIds(teacherId: number): number[] {
  return all<{ id: number }>("SELECT id FROM groups WHERE teacher_id = ?", teacherId).map((g) => g.id);
}

export function studentGroupIds(studentId: number): number[] {
  return all<{ group_id: number }>("SELECT group_id FROM group_members WHERE student_id = ?", studentId).map(
    (g) => g.group_id,
  );
}

/** Checks whether the teacher teaches this student in at least one group. */
export function teacherHasStudent(teacherId: number, studentId: number): boolean {
  const row = get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM group_members gm JOIN groups g ON g.id = gm.group_id
     WHERE g.teacher_id = ? AND gm.student_id = ?`,
    teacherId,
    studentId,
  );
  return (row?.c ?? 0) > 0;
}

/** All student ids visible to the user, within their organisation. */
export function accessibleStudentIds(user: SessionUser): number[] {
  if (isAdmin(user)) {
    if (user.role === "SUPER_ADMIN" && !user.orgId) {
      return all<{ id: number }>("SELECT id FROM students").map((r) => r.id);
    }
    return all<{ id: number }>("SELECT id FROM students WHERE org_id = ?", user.orgId).map((r) => r.id);
  }
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    if (!t) return [];
    return all<{ id: number }>(
      `SELECT DISTINCT gm.student_id AS id FROM group_members gm JOIN groups g ON g.id = gm.group_id
       WHERE g.teacher_id = ?`,
      t.id,
    ).map((r) => r.id);
  }
  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    return s ? [s.id] : [];
  }
  if (user.role === "PARENT") return childrenOfParent(user.id).map((c) => c.id);
  return [];
}

/** Throws 403/404 unless the user may read this student. Returns the student's user id + org. */
export function assertStudentAccess(user: SessionUser, studentId: number): StudentRow {
  const s = get<StudentRow>(
    `SELECT s.id, s.user_id, s.org_id, u.full_name, u.email
     FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    studentId,
  );
  if (!s) throw notFound("Ученик не найден");
  if (isAdmin(user)) {
    if (user.role === "ADMIN" && s.org_id !== user.orgId) throw forbidden("Ученик принадлежит другому центру");
    return s;
  }
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    if (!t || !teacherHasStudent(t.id, studentId)) throw forbidden("Этот ученик не учится в ваших группах");
    return s;
  }
  if (user.role === "STUDENT" && s.user_id === user.id) return s;
  if (user.role === "PARENT" && childrenOfParent(user.id).some((c) => c.id === studentId)) return s;
  throw forbidden("Нет доступа к данным этого ученика");
}

/** Throws unless the user may view the group. Returns group row. */
export function assertGroupAccess(user: SessionUser, groupId: number) {
  const g = get<{
    id: number;
    org_id: number;
    teacher_id: number | null;
    course_id: number | null;
    name: string;
    capacity: number;
    branch_id: number | null;
    is_active: number;
  }>("SELECT * FROM groups WHERE id = ?", groupId);
  if (!g) throw notFound("Группа не найдена");
  if (isAdmin(user)) {
    if (user.role === "ADMIN" && g.org_id !== user.orgId) throw forbidden("Группа другого центра");
    return g;
  }
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    if (!t || g.teacher_id !== t.id) throw forbidden("Группа не назначена вам");
    return g;
  }
  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    if (s && get("SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id = ?", groupId, s.id)) return g;
  }
  if (user.role === "PARENT") {
    const kids = childrenOfParent(user.id).map((c) => c.id);
    if (kids.length) {
      const ph = kids.map(() => "?").join(",");
      if (get(`SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id IN (${ph})`, groupId, ...kids)) return g;
    }
  }
  throw forbidden("Нет доступа к этой группе");
}

/** Throws unless the user may see this teacher's data. */
export function assertTeacherAccess(user: SessionUser, teacherId: number) {
  const t = get<{ id: number; user_id: number; org_id: number }>(
    "SELECT id, user_id, org_id FROM teachers WHERE id = ?",
    teacherId,
  );
  if (!t) throw notFound("Преподаватель не найден");
  if (isAdmin(user)) {
    if (user.role === "ADMIN" && t.org_id !== user.orgId) throw forbidden();
    return t;
  }
  if (t.user_id !== user.id) throw forbidden();
  return t;
}

/** Ensures a session/lesson belongs to one of the teacher's groups (or admin's org). */
export function assertSessionAccess(user: SessionUser, sessionId: number) {
  const s = get<{
    id: number;
    org_id: number;
    schedule_id: number;
    group_id: number;
    teacher_id: number | null;
    status: string;
    starts_at: string;
    ends_at: string;
    topic: string | null;
  }>("SELECT * FROM sessions WHERE id = ?", sessionId);
  if (!s) throw notFound("Занятие не найдено");
  const g = get<{ teacher_id: number | null; org_id: number }>("SELECT teacher_id, org_id FROM groups WHERE id = ?", s.group_id);
  if (isAdmin(user)) {
    if (user.role === "ADMIN" && s.org_id !== user.orgId) throw forbidden();
    return s;
  }
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    if (t && g && g.teacher_id === t.id) return s;
  }
  throw forbidden("Нет доступа к этому занятию");
}
