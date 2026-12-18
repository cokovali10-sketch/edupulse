import { all, get, parseJson } from "./db";
import { addDays, startOfDayInTz } from "./time";
import { computeLevelState, getStudentStats, studentAchievements } from "./gamification";
import { getLevels } from "./settings";
import { parentOf, studentOf, teacherOf, childrenOfParent } from "./access";
import type { SessionUser } from "./auth";

function orgTz(orgId: number): string {
  return get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
}

export function adminDashboard(orgId: number) {
  const tz = orgTz(orgId);
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const dayEnd = addDays(dayStart, 1);
  const iso = (d: Date) => d.toISOString();

  const students = get<{ c: number }>("SELECT COUNT(*) AS c FROM students WHERE org_id = ?", orgId)?.c ?? 0;
  const teachers = get<{ c: number }>("SELECT COUNT(*) AS c FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.org_id = ? AND u.is_active = 1", orgId)?.c ?? 0;
  const groups = get<{ c: number }>("SELECT COUNT(*) AS c FROM groups WHERE org_id = ? AND is_active = 1", orgId)?.c ?? 0;
  const activeCourses = get<{ c: number }>("SELECT COUNT(*) AS c FROM courses WHERE org_id = ? AND is_published = 1", orgId)?.c ?? 0;

  const todayRows = all<{ status: string; c: number }>(
    `SELECT a.status AS status, COUNT(*) AS c FROM attendance a JOIN sessions s ON s.id = a.session_id
     WHERE s.org_id = ? AND s.starts_at >= ? AND s.starts_at < ? AND s.status != 'CANCELLED' GROUP BY a.status`,
    orgId,
    iso(dayStart),
    iso(dayEnd),
  );
  const today: Record<string, number> = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
  for (const r of todayRows) today[r.status] = r.c;
  const todayMarked = today.PRESENT + today.LATE + today.ABSENT + today.EXCUSED;
  const todaySessions = get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM schedules WHERE org_id = ? AND starts_at >= ? AND starts_at < ? AND status != 'CANCELLED'",
    orgId,
    iso(dayStart),
    iso(dayEnd),
  )?.c ?? 0;
  const todayExpected = get<{ c: number }>(
    `SELECT COUNT(DISTINCT gm.student_id) AS c FROM schedules sc JOIN group_members gm ON gm.group_id = sc.group_id
     WHERE sc.org_id = ? AND sc.starts_at >= ? AND sc.starts_at < ? AND sc.status != 'CANCELLED'`,
    orgId,
    iso(dayStart),
    iso(dayEnd),
  )?.c ?? 0;

  const overall = get<{ total: number; attended: number; absent: number; late: number; excused: number }>(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS attended,
            COALESCE(SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent,
            COALESCE(SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END), 0) AS late,
            COALESCE(SUM(CASE WHEN a.status = 'EXCUSED' THEN 1 ELSE 0 END), 0) AS excused
     FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.org_id = ? AND s.status != 'CANCELLED'`,
    orgId,
  ) ?? { total: 0, attended: 0, absent: 0, late: 0, excused: 0 };

  const since30 = addDays(now, -30).toISOString();
  const newRegistrations = get<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE org_id = ? AND created_at >= ?", orgId, since30)?.c ?? 0;
  const recentRegistrations = all<{ id: number; full_name: string; role: string; created_at: string }>(
    "SELECT id, full_name, role, created_at FROM users WHERE org_id = ? ORDER BY created_at DESC, id DESC LIMIT 6",
    orgId,
  );

  const recentActions = all<{ id: number; actor_name: string | null; action: string; entity_type: string | null; entity_id: string | null; meta: string | null; created_at: string }>(
    "SELECT id, actor_name, action, entity_type, entity_id, meta, created_at FROM audit_logs WHERE org_id = ? ORDER BY id DESC LIMIT 10",
    orgId,
  ).map((a) => ({ ...a, meta: parseJson<Record<string, unknown>>(a.meta, {}) }));

  // 14-day activity chart (sessions + attendance outcomes per day in the centre's timezone).
  const activity: { date: string; sessions: number; present: number; absent: number; late: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const dStart = addDays(dayStart, -i);
    const dEnd = addDays(dStart, 1);
    const row = get<{ sessions: number; present: number; absent: number; late: number }>(
      `SELECT COUNT(DISTINCT s.id) AS sessions,
              COALESCE(SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS present,
              COALESCE(SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent,
              COALESCE(SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END), 0) AS late
       FROM sessions s LEFT JOIN attendance a ON a.session_id = s.id
       WHERE s.org_id = ? AND s.starts_at >= ? AND s.starts_at < ?`,
      orgId,
      iso(dStart),
      iso(dEnd),
    );
    activity.push({ date: dStart.toISOString().slice(0, 10), sessions: row?.sessions ?? 0, present: row?.present ?? 0, absent: row?.absent ?? 0, late: row?.late ?? 0 });
  }

  // Progress distribution across levels.
  const levels = getLevels(orgId);
  const xpRows = all<{ user_id: number; xp: number }>(
    `SELECT u.id AS user_id, COALESCE((SELECT SUM(x.amount) FROM xp_transactions x WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.compensates_id IS NULL), 0) AS xp
     FROM students s JOIN users u ON u.id = s.user_id WHERE s.org_id = ?`,
    orgId,
  );
  const dist = new Map<number, number>();
  let totalXp = 0;
  for (const r of xpRows) {
    totalXp += Number(r.xp);
    let lv = 1;
    for (const l of levels) if (Number(r.xp) >= l.xp_required) lv = l.level;
    dist.set(lv, (dist.get(lv) ?? 0) + 1);
  }
  const progressByLevel = levels.map((l) => ({ level: l.level, name: l.name, students: dist.get(l.level) ?? 0 }));
  const avgXp = xpRows.length ? Math.round(totalXp / xpRows.length) : 0;
  const achievementsAwarded = get<{ c: number }>("SELECT COUNT(*) AS c FROM student_achievements sa JOIN students s ON s.id = sa.student_id WHERE s.org_id = ?", orgId)?.c ?? 0;

  const upcoming = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; teacher: string | null; course_color: string | null; course: string | null }>(
    `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, tu.full_name AS teacher, c.color AS course_color, c.title AS course
     FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN users tu ON tu.id = (SELECT user_id FROM teachers WHERE id = sc.teacher_id)
     LEFT JOIN courses c ON c.id = g.course_id
     WHERE sc.org_id = ? AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 8`,
    orgId,
    now.toISOString(),
  );

  return {
    timezone: tz,
    totals: { students, teachers, groups, activeCourses },
    today: { ...today, marked: todayMarked, sessions: todaySessions, expected: todayExpected },
    attendance: {
      total: overall.total,
      attended: overall.attended + overall.late,
      present: overall.attended,
      absent: overall.absent,
      late: overall.late,
      excused: overall.excused,
      rate: overall.total ? Math.round(((overall.attended + overall.late + overall.excused) / overall.total) * 100) : 0,
    },
    newRegistrations,
    recentRegistrations,
    recentActions,
    activity,
    progress: { byLevel: progressByLevel, avgXp, achievementsAwarded, totalXp },
    upcoming,
  };
}

export function teacherDashboard(user: SessionUser) {
  const t = teacherOf(user.id);
  if (!t) return { groups: [], today: [], upcoming: [], pending: [], counts: { groups: 0, students: 0, pending: 0 }, weekLoad: [] };
  const tz = orgTz(t.org_id);
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const dayEnd = addDays(dayStart, 1);
  const groups = all<{ id: number; name: string; capacity: number; course: string | null; course_color: string | null; members: number; branch: string | null }>(
    `SELECT g.id, g.name, g.capacity, c.title AS course, c.color AS course_color, b.name AS branch,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN branches b ON b.id = g.branch_id
     WHERE g.teacher_id = ? AND g.is_active = 1 ORDER BY g.name`,
    t.id,
  );
  const gids = groups.map((g) => g.id);
  const ph = gids.map(() => "?").join(",");
  const today = gids.length
    ? all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; group_id: number; session_id: number | null; session_status: string | null; marked: number; present: number; absent: number; members: number }>(
        `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, g.id AS group_id,
                s.id AS session_id, s.status AS session_status,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS marked,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status IN ('PRESENT','LATE')) AS present,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'ABSENT') AS absent,
                (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
         FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN sessions s ON s.schedule_id = sc.id
         WHERE sc.group_id IN (${ph}) AND sc.starts_at >= ? AND sc.starts_at < ? AND sc.status != 'CANCELLED'
         ORDER BY sc.starts_at ASC`,
        ...gids,
        dayStart.toISOString(),
        dayEnd.toISOString(),
      )
    : [];
  const upcoming = gids.length
    ? all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; group_id: number; course_color: string | null }>(
        `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, g.id AS group_id, c.color AS course_color
         FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN courses c ON c.id = g.course_id
         WHERE sc.group_id IN (${ph}) AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 6`,
        ...gids,
        now.toISOString(),
      )
    : [];
  const pending = gids.length
    ? all<{ id: number; student_name: string; assignment_title: string; submitted_at: string; assignment_id: number; group_name: string }>(
        `SELECT sub.id, su.full_name AS student_name, a.title AS assignment_title, sub.submitted_at, a.id AS assignment_id, g.name AS group_name
         FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id JOIN groups g ON g.id = a.group_id
         JOIN students st ON st.id = sub.student_id JOIN users su ON su.id = st.user_id
         WHERE a.group_id IN (${ph}) AND sub.status = 'SUBMITTED' ORDER BY sub.submitted_at ASC LIMIT 8`,
        ...gids,
      )
    : [];
  const students = gids.length
    ? get<{ c: number }>(`SELECT COUNT(DISTINCT student_id) AS c FROM group_members WHERE group_id IN (${ph})`, ...gids)?.c ?? 0
    : 0;
  const pendingCount = gids.length
    ? get<{ c: number }>(`SELECT COUNT(*) AS c FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE a.group_id IN (${ph}) AND sub.status = 'SUBMITTED'`, ...gids)?.c ?? 0
    : 0;
  return {
    timezone: tz,
    groups,
    today,
    upcoming,
    pending,
    counts: { groups: groups.length, students, pending: pendingCount },
  };
}

export interface StudentGroupProgress {
  groupId: number;
  name: string;
  course: string | null;
  courseColor: string | null;
  teacher: string | null;
  modulesTotal: number;
  modulesDone: number;
  progress: number;
  attendanceRate: number;
}

export function studentGroupProgress(studentId: number): StudentGroupProgress[] {
  const groups = all<{ id: number; name: string; course_id: number | null; course: string | null; color: string | null; teacher: string | null }>(
    `SELECT g.id, g.name, g.course_id, c.title AS course, c.color AS color, tu.full_name AS teacher
     FROM group_members gm JOIN groups g ON g.id = gm.group_id LEFT JOIN courses c ON c.id = g.course_id
     LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
     WHERE gm.student_id = ? AND g.is_active = 1 ORDER BY g.name`,
    studentId,
  );
  return groups.map((g) => {
    const modulesTotal = g.course_id ? get<{ c: number }>("SELECT COUNT(*) AS c FROM course_modules WHERE course_id = ?", g.course_id)?.c ?? 0 : 0;
    const modulesDone = g.course_id
      ? get<{ c: number }>(
          `SELECT COUNT(*) AS c FROM module_completions mc JOIN course_modules m ON m.id = mc.module_id
           WHERE mc.student_id = ? AND m.course_id = ?`,
          studentId,
          g.course_id,
        )?.c ?? 0
      : 0;
    const att = get<{ total: number; ok: number }>(
      `SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN a.status IN ('PRESENT','LATE','EXCUSED') THEN 1 ELSE 0 END), 0) AS ok
       FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_id = ? AND s.group_id = ?`,
      studentId,
      g.id,
    );
    const progress = modulesTotal ? Math.min(100, Math.round((modulesDone / modulesTotal) * 100)) : 0;
    return {
      groupId: g.id,
      name: g.name,
      course: g.course,
      courseColor: g.color,
      teacher: g.teacher,
      modulesTotal,
      modulesDone,
      progress,
      attendanceRate: att && att.total ? Math.round((att.ok / att.total) * 100) : 0,
    };
  });
}

export function studentDashboard(user: SessionUser) {
  const s = studentOf(user.id);
  if (!s) return null;
  const orgId = s.org_id;
  const tz = orgTz(orgId);
  const level = computeLevelState(user.id, orgId);
  const stats = getStudentStats(s.id, orgId);
  const achievements = studentAchievements(s.id);
  const recentXp = all<{ id: number; amount: number; reason: string; source_type: string; created_at: string }>(
    "SELECT id, amount, reason, source_type, created_at FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL ORDER BY id DESC LIMIT 6",
    user.id,
  );
  const gids = all<{ group_id: number }>("SELECT group_id FROM group_members WHERE student_id = ?", s.id).map((r) => r.group_id);
  const ph = gids.map(() => "?").join(",");
  const upcoming = gids.length
    ? all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; teacher: string | null; course_color: string | null }>(
        `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, tu.full_name AS teacher, c.color AS course_color
         FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN courses c ON c.id = g.course_id
         LEFT JOIN teachers t ON t.id = sc.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
         WHERE sc.group_id IN (${ph}) AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 5`,
        ...gids,
        new Date().toISOString(),
      )
    : [];
  const assignments = gids.length
    ? all<{ id: number; title: string; description: string | null; due_at: string | null; xp_reward: number; group_name: string; submission_status: string | null; score: number | null }>(
        `SELECT a.id, a.title, a.description, a.due_at, a.xp_reward, g.name AS group_name, sub.status AS submission_status, sub.score
         FROM assignments a JOIN groups g ON g.id = a.group_id
         LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
         WHERE a.group_id IN (${ph}) AND a.is_published = 1 AND (sub.id IS NULL OR sub.status = 'RETURNED')
         ORDER BY (a.due_at IS NULL), a.due_at ASC LIMIT 6`,
        s.id,
        ...gids,
      )
    : [];
  const portfolio = get<{ slug: string; is_public: number }>("SELECT slug, is_public FROM portfolios WHERE student_id = ?", s.id);
  return {
    studentId: s.id,
    timezone: tz,
    level,
    stats,
    achievements: achievements.slice(0, 6),
    achievementsTotal: achievements.length,
    recentXp,
    upcoming,
    assignments,
    groupProgress: studentGroupProgress(s.id),
    portfolio: portfolio ?? null,
  };
}

export function parentDashboard(user: SessionUser) {
  const p = parentOf(user.id);
  if (!p) return { children: [] };
  const orgId = p.org_id;
  const tz = orgTz(orgId);
  const kids = childrenOfParent(user.id);
  const children = kids.map((k) => {
    const level = computeLevelState(k.user_id, orgId);
    const stats = getStudentStats(k.id, orgId);
    const gids = all<{ group_id: number }>("SELECT group_id FROM group_members WHERE student_id = ?", k.id).map((r) => r.group_id);
    const upcoming = gids.length
      ? all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string }>(
          `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name
           FROM schedules sc JOIN groups g ON g.id = sc.group_id
           WHERE sc.group_id IN (${gids.map(() => "?").join(",")}) AND sc.starts_at >= ? AND sc.status != 'CANCELLED'
           ORDER BY sc.starts_at ASC LIMIT 3`,
          ...gids,
          new Date().toISOString(),
        )
      : [];
    const recentXp = all<{ amount: number; reason: string; created_at: string }>(
      "SELECT amount, reason, created_at FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL ORDER BY id DESC LIMIT 4",
      k.user_id,
    );
    const recentAttendance = all<{ status: string; starts_at: string; group_name: string }>(
      `SELECT a.status, s.starts_at, g.name AS group_name FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
       WHERE a.student_id = ? ORDER BY s.starts_at DESC LIMIT 6`,
      k.id,
    );
    const feedback = all<{ feedback: string; score: number | null; reviewed_at: string; assignment_title: string; teacher: string | null }>(
      `SELECT sub.feedback, sub.score, sub.reviewed_at, a.title AS assignment_title, tu.full_name AS teacher
       FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id
       LEFT JOIN groups g ON g.id = a.group_id LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
       WHERE sub.student_id = ? AND sub.feedback IS NOT NULL AND sub.feedback <> '' ORDER BY sub.reviewed_at DESC LIMIT 3`,
      k.id,
    );
    const ach = studentAchievements(k.id);
    const assignments = all<{ id: number; title: string; due_at: string | null; submission_status: string | null }>(
      `SELECT a.id, a.title, a.due_at, sub.status AS submission_status FROM assignments a
       JOIN group_members gm ON gm.group_id = a.group_id AND gm.student_id = ?
       LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = gm.student_id
       WHERE a.is_published = 1 AND (sub.id IS NULL OR sub.status = 'RETURNED') AND a.due_at IS NOT NULL ORDER BY a.due_at ASC LIMIT 4`,
      k.id,
    );
    return {
      studentId: k.id,
      name: k.full_name,
      level,
      stats,
      upcoming,
      recentXp,
      recentAttendance,
      feedback,
      achievements: ach.slice(0, 4),
      achievementsTotal: ach.length,
      assignments,
      groupProgress: studentGroupProgress(k.id),
    };
  });
  return { timezone: tz, children };
}
