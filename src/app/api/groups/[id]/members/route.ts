import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { get, run } from "@/lib/db";
import { assertGroupAccess, isAdmin } from "@/lib/access";
import { audit } from "@/lib/audit";

const schema = z.object({ studentId: z.coerce.number().int().positive() });

/** Admins can manage any group; teachers can manage the roster of their own groups. */
export const POST = route<{ id: string }>({ permission: "groups.view" }, async (req, { user, params, ip }) => {
  const groupId = Number(params.id);
  const g = assertGroupAccess(user, groupId);
  if (!isAdmin(user) && !(user.role === "TEACHER")) throw forbidden();
  const { studentId } = validate(schema, await readJson(req));
  const s = get<{ id: number; org_id: number; full_name: string }>(
    "SELECT s.id, s.org_id, u.full_name FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?",
    studentId,
  );
  if (!s || s.org_id !== g.org_id) throw badRequest("Ученик не найден в этом центре");
  if (get("SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id = ?", groupId, studentId)) throw badRequest("Ученик уже состоит в группе");
  const count = get<{ c: number }>("SELECT COUNT(*) AS c FROM group_members WHERE group_id = ?", groupId)?.c ?? 0;
  if (count >= g.capacity) throw badRequest(`Группа заполнена: ${count}/${g.capacity}`);
  run("INSERT INTO group_members (group_id, student_id) VALUES (?, ?)", groupId, studentId);
  audit({ orgId: g.org_id, actorId: user.id, actorName: user.name, action: "group.add_member", entityType: "group", entityId: groupId, meta: { studentId }, ip });
  return { added: true, studentName: s.full_name };
});

export const DELETE = route<{ id: string }>({ permission: "groups.view" }, async (req, { user, params, ip }) => {
  const groupId = Number(params.id);
  const g = assertGroupAccess(user, groupId);
  if (!isAdmin(user) && !(user.role === "TEACHER")) throw forbidden();
  const studentId = Number(new URL(req.url).searchParams.get("studentId"));
  if (!studentId) throw badRequest("Не указан studentId");
  const res = run("DELETE FROM group_members WHERE group_id = ? AND student_id = ?", groupId, studentId);
  if (res.changes === 0) throw badRequest("Ученик не состоит в этой группе");
  audit({ orgId: g.org_id, actorId: user.id, actorName: user.name, action: "group.remove_member", entityType: "group", entityId: groupId, meta: { studentId }, ip });
  return { removed: true };
});
