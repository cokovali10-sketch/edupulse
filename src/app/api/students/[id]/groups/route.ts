import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { assertStudentAccess } from "@/lib/access";
import { audit } from "@/lib/audit";

const schema = z.object({ groupId: z.coerce.number().int().positive() });

export const POST = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const { groupId } = validate(schema, await readJson(req));
  const g = get<{ id: number; org_id: number; capacity: number; name: string; members: number }>(
    "SELECT g.id, g.org_id, g.capacity, g.name, (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members FROM groups g WHERE g.id = ?",
    groupId,
  );
  if (!g || g.org_id !== s.org_id) throw badRequest("Группа не найдена в этом центре");
  if (get("SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id = ?", groupId, studentId)) throw badRequest("Ученик уже состоит в этой группе");
  if (g.members >= g.capacity) throw badRequest(`Группа «${g.name}» заполнена (${g.members}/${g.capacity})`);
  run("INSERT INTO group_members (group_id, student_id) VALUES (?, ?)", groupId, studentId);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "group.add_member", entityType: "group", entityId: groupId, meta: { studentId }, ip });
  return { added: true };
});

export const DELETE = route<{ id: string }>({ permission: "students.manage" }, async (req, { user, params, ip }) => {
  const studentId = Number(params.id);
  const s = assertStudentAccess(user, studentId);
  const groupId = Number(new URL(req.url).searchParams.get("groupId"));
  if (!groupId) throw badRequest("Не указан groupId");
  const res = run("DELETE FROM group_members WHERE group_id = ? AND student_id = ?", groupId, studentId);
  if (res.changes === 0) throw badRequest("Ученик не состоит в этой группе");
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "group.remove_member", entityType: "group", entityId: groupId, meta: { studentId }, ip });
  return { removed: true };
});
