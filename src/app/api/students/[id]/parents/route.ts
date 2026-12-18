import { z } from "zod";
import { route, readJson, validate, badRequest, notFound } from "@/lib/api";
import { get, insert, run, tx } from "@/lib/db";
import { assertStudentAccess } from "@/lib/access";
import { hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";

const schema = z.object({
  parentId: z.coerce.number().int().positive().optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  password: z.string().min(8).max(200).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  relation: z.string().trim().max(40).optional(),
});

export const POST = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const body = validate(schema, await readJson(req));
  const relation = body.relation || "parent";

  if (body.parentId) {
    const parent = get<{ id: number; org_id: number; user_id: number }>("SELECT id, org_id, user_id FROM parents WHERE id = ?", body.parentId);
    if (!parent || parent.org_id !== s.org_id) throw badRequest("Родитель не найден в этом центре");
    const res = run("INSERT OR IGNORE INTO parent_student_relations (parent_id, student_id, relation) VALUES (?, ?, ?)", parent.id, studentId, relation);
    if (res.changes === 0) throw badRequest("Этот родитель уже привязан к ученику");
    audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "student.link_parent", entityType: "student", entityId: studentId, meta: { parentId: parent.id }, ip });
    return { relationId: res.lastInsertRowid, parentId: parent.id };
  }

  if (!body.fullName || !body.email || !body.password) throw badRequest("Укажите ФИО, email и пароль нового родителя (или выберите существующего)");
  if (get("SELECT 1 AS x FROM users WHERE email = ?", body.email)) throw badRequest("Пользователь с таким email уже существует");

  const created = tx(() => {
    const userId = insert(
      "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, phone, avatar_color) VALUES (?, ?, ?, ?, ?, 'PARENT', ?, '#F472B6')",
      s.org_id,
      user.branchId ?? null,
      body.email!,
      hashPassword(body.password!),
      body.fullName!,
      body.phone ?? null,
    );
    const parentId = insert("INSERT INTO parents (user_id, org_id) VALUES (?, ?)", userId, s.org_id);
    const relId = insert("INSERT INTO parent_student_relations (parent_id, student_id, relation) VALUES (?, ?, ?)", parentId, studentId, relation);
    return { userId, parentId, relId };
  });
  notifyUser({
    orgId: s.org_id,
    userId: created.userId,
    type: "PARENT_LINKED",
    title: "Вы привязаны к ученику",
    body: `Вам доступен кабинет родителя: посещаемость, прогресс и задания ученика ${s.full_name ?? ""}.`,
    dedupeKey: `parent-linked:${created.userId}:${studentId}`,
  });
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "parent.create_and_link", entityType: "student", entityId: studentId, meta: { parentId: created.parentId, email: body.email }, ip });
  return { relationId: created.relId, parentId: created.parentId, userId: created.userId };
});

export const DELETE = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const url = new URL(req.url);
  const relationId = Number(url.searchParams.get("relationId"));
  if (!relationId) throw badRequest("Не указан relationId");
  const rel = get<{ id: number; student_id: number }>("SELECT id, student_id FROM parent_student_relations WHERE id = ?", relationId);
  if (!rel || rel.student_id !== studentId) throw notFound("Связь не найдена");
  run("DELETE FROM parent_student_relations WHERE id = ?", relationId);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "student.unlink_parent", entityType: "student", entityId: studentId, meta: { relationId }, ip });
  return { unlinked: true };
});
