import { route, forbidden } from "@/lib/api";
import { all, get } from "@/lib/db";
import { accessibleStudentIds, assertGroupAccess, assertStudentAccess, isAdmin, teacherOf } from "@/lib/access";
import { attendanceRowsForStudent } from "@/lib/queries";
import { addDays, startOfDayInTz } from "@/lib/time";

function parseDateBound(raw: string | null, tz: string, isEnd: boolean): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    const base = startOfDayInTz(tz, new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
    return (isEnd ? addDays(base, 1) : base).toISOString();
  }
  const t = Date.parse(raw);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString();
}

/**
 * GET /api/attendance?studentId=...            → attendance history of one accessible student
 * GET /api/attendance?groupId=&from=&to=       → journal sessions in scope (teachers/admins)
 */
export const GET = route({ permission: "attendance.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  let studentId = Number(url.searchParams.get("studentId")) || null;
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone ?? "UTC";
  const fromIso = parseDateBound(from, tz, false);
  const toIso = parseDateBound(to, tz, true);

  if (!studentId && (user.role === "STUDENT" || user.role === "PARENT")) {
    const ids = accessibleStudentIds(user);
    if (ids.length === 0) return { mode: "student", items: [], studentId: null };
    studentId = ids[0];
  }

  if (studentId) {
    const s = assertStudentAccess(user, studentId);
    const sTz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", s.org_id)?.timezone ?? tz;
    const sFromIso = parseDateBound(from, sTz, false);
    const sToIso = parseDateBound(to, sTz, true);
    let rows = attendanceRowsForStudent(studentId, 300);
    if (sFromIso) rows = rows.filter((r) => r.starts_at >= sFromIso);
    if (sToIso) rows = rows.filter((r) => r.starts_at < sToIso);
    const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 } as Record<string, number>;
    for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
    const total = rows.length;
    return {
      mode: "student",
      studentId,
      studentName: s.full_name ?? null,
      counts,
      total,
      rate: total ? Math.round(((counts.PRESENT + counts.LATE + counts.EXCUSED) / total) * 100) : 0,
      items: rows,
    };
  }

  // Sessions journal (staff only).
  if (!isAdmin(user) && user.role !== "TEACHER") return { mode: "sessions", items: [] };
  const groupId = Number(url.searchParams.get("groupId")) || null;
  let gids: number[];
  if (isAdmin(user)) {
    if (groupId) {
      assertGroupAccess(user, groupId);
      gids = [groupId];
    } else {
      gids = all<{ id: number }>("SELECT id FROM groups WHERE org_id = ?", orgId).map((g) => g.id);
    }
  } else {
    const t = teacherOf(user.id);
    const own = t ? all<{ id: number }>("SELECT id FROM groups WHERE teacher_id = ?", t.id).map((g) => g.id) : [];
    if (groupId && !own.includes(groupId)) throw forbidden("Нет доступа к журналу этой группы");
    gids = groupId ? [groupId] : own;
  }
  if (gids.length === 0) return { mode: "sessions", items: [], timezone: tz };
  const ph = gids.map(() => "?").join(",");
  const params: (string | number)[] = [...gids];
  let dateSql = "";
  if (fromIso) {
    dateSql += " AND s.starts_at >= ?";
    params.push(fromIso);
  }
  if (toIso) {
    dateSql += " AND s.starts_at < ?";
    params.push(toIso);
  }
  const items = all<{
    session_id: number;
    schedule_id: number;
    group_id: number;
    group_name: string;
    course_color: string | null;
    starts_at: string;
    topic: string | null;
    status: string;
    marked: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    members: number;
  }>(
    `SELECT s.id AS session_id, s.schedule_id, s.group_id, g.name AS group_name, c.color AS course_color, s.starts_at, s.topic, s.status,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS marked,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'PRESENT') AS present,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'LATE') AS late,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'ABSENT') AS absent,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'EXCUSED') AS excused,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = s.group_id) AS members
     FROM sessions s JOIN groups g ON g.id = s.group_id LEFT JOIN courses c ON c.id = g.course_id
     WHERE s.group_id IN (${ph}) AND s.status != 'CANCELLED' ${dateSql}
     ORDER BY s.starts_at DESC LIMIT 80`,
    ...params,
  );
  return { mode: "sessions", items, timezone: get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone ?? "UTC" };
});
