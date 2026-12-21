import { z } from "zod";
import { route, readJson, validate, notFound, forbidden, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { isAdmin, teacherOf, studentOf, childrenOfParent, assertGroupAccess } from "@/lib/access";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";

interface AssignmentRow {
  id: number;
  org_id: number;
  group_id: number;
  course_id: number | null;
  title: string;
  description: string | null;
  resource_url: string | null;
  due_at: string | null;
  xp_reward: number;
  created_by: number | null;
  is_published: number;
  created_at: string;
}

function loadAssignment(id: number): AssignmentRow | undefined {
  return get<AssignmentRow>("SELECT * FROM assignments WHERE id = ?", id);
}

function canStaffManage(user: SessionUser, groupId: number, assignmentOrgId: number): boolean {
  if (user.role === "SUPER_ADMIN") return true;
  if (user.role === "ADMIN") return user.orgId === assignmentOrgId;
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    return Boolean(t && get("SELECT 1 AS x FROM groups WHERE id = ? AND teacher_id = ?", groupId, t.id));
  }
  return false;
}

export const GET = route<{ id: string }>({ permission: "assignments.view" }, async (_req, { user, params }) => {
  const id = Number(params.id);
  const a = loadAssignment(id);
  if (!a) throw notFound("Задание не найдено");
  if (user.role !== "SUPER_ADMIN" && user.orgId !== a.org_id) throw forbidden("Нет доступа к заданию другого центра");
  const group = get<{ name: string; color: string | null }>("SELECT g.name, c.color FROM groups g LEFT JOIN courses c ON c.id = g.course_id WHERE g.id = ?", a.group_id);
  const staff = canStaffManage(user, a.group_id, a.org_id);

  if (staff) {
    const submissions = all<{
      id: number;
      student_id: number;
      student_name: string;
      avatar_color: string | null;
      status: string;
      score: number | null;
      feedback: string | null;
      content: string | null;
      link_url: string | null;
      submitted_at: string;
      reviewed_at: string | null;
    }>(
      `SELECT sub.id, sub.student_id, u.full_name AS student_name, u.avatar_color, sub.status, sub.score, sub.feedback, sub.content, sub.link_url, sub.submitted_at, sub.reviewed_at
       FROM group_members gm JOIN students st ON st.id = gm.student_id JOIN users u ON u.id = st.user_id
       LEFT JOIN assignment_submissions sub ON sub.assignment_id = ? AND sub.student_id = gm.student_id
       WHERE gm.group_id = ? ORDER BY u.full_name COLLATE NOCASE`,
      id,
      a.group_id,
    );
    const members = all<{ id: number; full_name: string }>(
      "SELECT gm.student_id AS id, u.full_name FROM group_members gm JOIN students st ON st.id = gm.student_id JOIN users u ON u.id = st.user_id WHERE gm.group_id = ? ORDER BY u.full_name",
      a.group_id,
    );
    return { assignment: { ...a, group_name: group?.name, course_color: group?.color }, submissions, members, canManage: true };
  }

  // Student / parent: only their own (child's) submissions, and only if they belong to the group.
  let studentIds: number[] = [];
  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    if (s) studentIds = [s.id];
  } else if (user.role === "PARENT") {
    studentIds = childrenOfParent(user.id).map((c) => c.id);
  }
  const allowed = studentIds.filter((sid) => get("SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id = ?", a.group_id, sid));
  if (allowed.length === 0) throw forbidden("Задание не относится к вашим группам");
  const ph = allowed.map(() => "?").join(",");
  const submissions = all<{ id: number; student_id: number; status: string; score: number | null; feedback: string | null; content: string | null; link_url: string | null; submitted_at: string; reviewed_at: string | null; student_name: string }>(
    `SELECT sub.id, sub.student_id, sub.status, sub.score, sub.feedback, sub.content, sub.link_url, sub.submitted_at, sub.reviewed_at, u.full_name AS student_name
     FROM assignment_submissions sub JOIN students st ON st.id = sub.student_id JOIN users u ON u.id = st.user_id
     WHERE sub.assignment_id = ? AND sub.student_id IN (${ph})`,
    id,
    ...allowed,
  );
  return { assignment: { ...a, group_name: group?.name, course_color: group?.color }, submissions, canManage: false };
});

const patchSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  resourceUrl: z.string().trim().max(500).nullable().optional(),
  dueAt: z.string().nullable().optional(),
  xpReward: z.coerce.number().int().min(0).max(500).optional(),
  isPublished: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "assignments.manage" }, async (req, { user, params, ip }) => {
  const id = Number(params.id);
  const a = loadAssignment(id);
  if (!a) throw notFound("Задание не найдено");
  if (!canStaffManage(user, a.group_id, a.org_id)) throw forbidden("Задание относится к чужой группе или центру");
  const b = validate(patchSchema, await readJson(req));
  let due = a.due_at;
  if (b.dueAt !== undefined) {
    if (b.dueAt === null || b.dueAt === "") due = null;
    else if (Number.isNaN(Date.parse(b.dueAt))) throw badRequest("Некорректный дедлайн");
    else due = new Date(b.dueAt).toISOString();
  }
  run(
    "UPDATE assignments SET title = ?, description = ?, resource_url = ?, due_at = ?, xp_reward = ?, is_published = ? WHERE id = ?",
    b.title ?? a.title,
    b.description !== undefined ? b.description : a.description,
    b.resourceUrl !== undefined ? b.resourceUrl || null : a.resource_url,
    due,
    b.xpReward ?? a.xp_reward,
    b.isPublished !== undefined ? (b.isPublished ? 1 : 0) : a.is_published,
    id,
  );
  audit({ orgId: a.org_id, actorId: user.id, actorName: user.name, action: "assignment.update", entityType: "assignment", entityId: id, meta: { fields: Object.keys(b) }, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "assignments.manage" }, async (_req, { user, params, ip }) => {
  const id = Number(params.id);
  const a = loadAssignment(id);
  if (!a) throw notFound("Задание не найдено");
  if (!canStaffManage(user, a.group_id, a.org_id)) throw forbidden("Задание относится к чужой группе или центру");
  run("DELETE FROM assignments WHERE id = ?", id);
  audit({ orgId: a.org_id, actorId: user.id, actorName: user.name, action: "assignment.delete", entityType: "assignment", entityId: id, meta: { title: a.title }, ip });
  return { deleted: true };
});
