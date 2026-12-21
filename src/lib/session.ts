import { all, get, parseJson } from "./db";
import { getOrgSettings } from "./settings";
import { ensureSession } from "./attendance";

export function sessionDetail(sessionId: number) {
  const s = get<{
    id: number;
    org_id: number;
    schedule_id: number;
    group_id: number;
    teacher_id: number | null;
    starts_at: string;
    ends_at: string;
    topic: string | null;
    status: string;
    completed_at: string | null;
  }>("SELECT * FROM sessions WHERE id = ?", sessionId);
  if (!s) return null;
  const meta = get<{ group_name: string; course: string | null; course_color: string | null; teacher: string | null; room: string | null }>(
    `SELECT g.name AS group_name, c.title AS course, c.color AS course_color, tu.full_name AS teacher, sc.room
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
     LEFT JOIN users tu ON tu.id = t.user_id LEFT JOIN schedules sc ON sc.id = ? WHERE g.id = ?`,
    s.schedule_id,
    s.group_id,
  );
  const members = all<{
    student_id: number;
    user_id: number;
    full_name: string;
    avatar_color: string | null;
    grade: string | null;
    status: string | null;
    note: string | null;
    marked_at: string | null;
  }>(
    `SELECT gm.student_id, u.id AS user_id, u.full_name, u.avatar_color, st.grade, a.status, a.note, a.marked_at
     FROM group_members gm JOIN students st ON st.id = gm.student_id JOIN users u ON u.id = st.user_id
     LEFT JOIN attendance a ON a.session_id = ? AND a.student_id = gm.student_id
     WHERE gm.group_id = ? ORDER BY u.full_name COLLATE NOCASE`,
    sessionId,
    s.group_id,
  );
  const settings = getOrgSettings(s.org_id);
  const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 } as Record<string, number>;
  for (const m of members) if (m.status) counts[m.status] = (counts[m.status] ?? 0) + 1;
  const studentNames = new Map(members.map((m) => [m.student_id, m.full_name]));
  const corrections = all<{ id: number; actor_name: string | null; action: string; meta: string | null; created_at: string }>(
    `SELECT id, actor_name, action, meta, created_at FROM audit_logs
     WHERE org_id = ? AND entity_type = 'attendance' AND action IN ('attendance.correct','attendance.update')
       AND json_extract(meta, '$.sessionId') = ?
     ORDER BY id DESC LIMIT 40`,
    s.org_id,
    sessionId,
  ).map((c) => {
    const meta = parseJson<{ studentId?: number; from?: string; to?: string }>(c.meta, {});
    return {
      id: c.id,
      actorName: c.actor_name,
      action: c.action,
      studentId: meta.studentId ?? null,
      studentName: meta.studentId ? studentNames.get(meta.studentId) ?? `#${meta.studentId}` : null,
      from: meta.from ?? null,
      to: meta.to ?? null,
      createdAt: c.created_at,
    };
  });
  return {
    session: {
      id: s.id,
      scheduleId: s.schedule_id,
      groupId: s.group_id,
      startsAt: s.starts_at,
      endsAt: s.ends_at,
      topic: s.topic,
      status: s.status,
      completedAt: s.completed_at,
      groupName: meta?.group_name ?? "",
      course: meta?.course ?? null,
      courseColor: meta?.course_color ?? null,
      teacher: meta?.teacher ?? null,
      room: meta?.room ?? null,
    },
    members,
    counts,
    corrections,
    marked: members.filter((m) => m.status).length,
    total: members.length,
    xpRules: settings.gamification.attendanceXp,
    timezone: get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", s.org_id)?.timezone ?? "UTC",
  };
}

export { ensureSession };
