import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, insert, tx } from "@/lib/db";
import { isAdmin, assertGroupAccess } from "@/lib/access";
import { assertNoConflicts, notifyScheduleChange } from "@/lib/schedule";
import { tzOffsetMs } from "@/lib/time";
import { audit } from "@/lib/audit";

const DAY = 86400_000;
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Некорректная дата");

function visibleGroupIdsFor(user: { id: number; role: string; orgId: number | null }): number[] {
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
    return all<{ id: number }>("SELECT id FROM groups WHERE org_id = ?", user.orgId ?? 0).map((r) => r.id);
  }
  if (user.role === "TEACHER") {
    return all<{ id: number }>("SELECT g.id FROM groups g JOIN teachers t ON t.id = g.teacher_id WHERE t.user_id = ?", user.id).map((r) => r.id);
  }
  if (user.role === "STUDENT") {
    return all<{ group_id: number }>("SELECT gm.group_id FROM group_members gm JOIN students s ON s.id = gm.student_id WHERE s.user_id = ?", user.id).map((r) => r.group_id);
  }
  return all<{ group_id: number }>(
    `SELECT DISTINCT gm.group_id FROM parent_student_relations r JOIN parents p ON p.id = r.parent_id
     JOIN group_members gm ON gm.student_id = r.student_id WHERE p.user_id = ?`,
    user.id,
  ).map((r) => r.group_id);
}

export const GET = route({ permission: "schedule.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const groupId = Number(url.searchParams.get("groupId")) || null;
  const fromIso = from && !Number.isNaN(Date.parse(from)) ? new Date(from).toISOString() : new Date(Date.now() - 7 * DAY).toISOString();
  const toIso = to && !Number.isNaN(Date.parse(to)) ? new Date(to).toISOString() : new Date(Date.now() + 21 * DAY).toISOString();
  let gids = visibleGroupIdsFor(user);
  if (groupId) {
    if (isAdmin(user)) assertGroupAccess(user, groupId);
    else if (!gids.includes(groupId)) throw forbidden("Нет доступа к расписанию этой группы");
    gids = [groupId];
  }
  if (gids.length === 0) return { items: [], timezone: get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone ?? "UTC" };
  const ph = gids.map(() => "?").join(",");
  const items = all<{
    id: number;
    group_id: number;
    group_name: string;
    title: string;
    room: string | null;
    starts_at: string;
    ends_at: string;
    status: string;
    course: string | null;
    course_color: string | null;
    teacher: string | null;
    branch: string | null;
    session_id: number | null;
    session_status: string | null;
    marked: number;
    members: number;
  }>(
    `SELECT sc.id, sc.group_id, g.name AS group_name, sc.title, sc.room, sc.starts_at, sc.ends_at, sc.status,
            c.title AS course, c.color AS course_color, tu.full_name AS teacher, b.name AS branch,
            s.id AS session_id, s.status AS session_status,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS marked,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN courses c ON c.id = g.course_id
     LEFT JOIN teachers t ON t.id = sc.teacher_id LEFT JOIN users tu ON tu.id = t.user_id LEFT JOIN branches b ON b.id = sc.branch_id
     LEFT JOIN sessions s ON s.schedule_id = sc.id
     WHERE sc.group_id IN (${ph}) AND sc.starts_at >= ? AND sc.starts_at <= ?
     ORDER BY sc.starts_at ASC LIMIT 500`,
    ...gids,
    fromIso,
    toIso,
  );
  const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone ?? "UTC";
  return { items, timezone: tz, canManage: user.role === "ADMIN" || user.role === "SUPER_ADMIN", from: fromIso, to: toIso };
});

const createSchema = z.object({
  groupId: z.coerce.number().int().positive(),
  startsAt: isoDate,
  endsAt: isoDate,
  room: z.string().trim().max(60).optional().nullable(),
  title: z.string().trim().max(160).optional().nullable(),
  repeatWeeks: z.coerce.number().int().min(1).max(16).optional(),
});

export const POST = route({ permission: "schedule.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  const g = get<{ id: number; org_id: number; name: string; teacher_id: number | null; branch_id: number | null; course_title: string | null }>(
    `SELECT g.id, g.org_id, g.name, g.teacher_id, g.branch_id, c.title AS course_title FROM groups g LEFT JOIN courses c ON c.id = g.course_id WHERE g.id = ?`,
    body.groupId,
  );
  if (!g || g.org_id !== orgId) throw badRequest("Группа не найдена в этом центре");
  if (!g.teacher_id) throw badRequest("Сначала назначьте преподавателя группе");
  const start = new Date(body.startsAt);
  const end = new Date(body.endsAt);
  if (end.getTime() <= start.getTime()) throw badRequest("Время окончания должно быть позже начала");
  if (end.getTime() - start.getTime() > 8 * 3600_000) throw badRequest("Занятие не может длиться дольше 8 часов");
  const weeks = body.repeatWeeks ?? 1;
  const room = body.room?.trim() || null;
  const title = body.title?.trim() || g.course_title || g.name;

  // Validate all occurrences before inserting anything, preserving wall-clock time across DST.
  const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
  const baseStartOff = tzOffsetMs(tz, start);
  const baseEndOff = tzOffsetMs(tz, end);
  const planned: { startsAt: string; endsAt: string }[] = [];
  for (let w = 0; w < weeks; w++) {
    const rawS = new Date(start.getTime() + w * 7 * DAY);
    const rawE = new Date(end.getTime() + w * 7 * DAY);
    const sDate = new Date(rawS.getTime() + (baseStartOff - tzOffsetMs(tz, rawS)));
    const eDate = new Date(rawE.getTime() + (baseEndOff - tzOffsetMs(tz, rawE)));
    const sIso = sDate.toISOString();
    const eIso = eDate.toISOString();
    assertNoConflicts({ orgId, groupId: g.id, teacherId: g.teacher_id, branchId: g.branch_id, room, startsAt: sIso, endsAt: eIso });
    planned.push({ startsAt: sIso, endsAt: eIso });
  }

  const ids = tx(() =>
    planned.map((p) =>
      insert(
        "INSERT INTO schedules (org_id, group_id, teacher_id, branch_id, title, room, starts_at, ends_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED', ?)",
        orgId,
        g.id,
        g.teacher_id,
        g.branch_id,
        title,
        room,
        p.startsAt,
        p.endsAt,
        user.id,
      ),
    ),
  );
  for (let i = 0; i < ids.length; i++) {
    if (i < 12) notifyScheduleChange({ id: ids[i], groupId: g.id, groupName: g.name, startsAt: planned[i].startsAt }, orgId, "created");
  }
  audit({ orgId, actorId: user.id, actorName: user.name, action: "schedule.create", entityType: "schedule", entityId: ids[0], meta: { groupId: g.id, occurrences: ids.length, startsAt: planned[0].startsAt }, ip });
  return { ids, created: ids.length };
});
