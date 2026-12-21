import { all, get, parseJson } from "./db";
import { addDays, startOfDayInTz } from "./time";
import { computeLevelState, getStudentStats, studentAchievements } from "./gamification";
import { getLevels } from "./settings";
import { parentOf, studentOf, teacherOf, childrenOfParent } from "./access";
import type { SessionUser } from "./auth";

export type DashboardPeriod = "week" | "month" | "year";

export interface DashboardFilters {
  period?: DashboardPeriod;
  groupId?: number | null;
  teacherId?: number | null;
  branchId?: number | null;
}

function orgTz(orgId: number): string {
  return get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
}

function periodBounds(tz: string, period: DashboardPeriod, now = new Date()) {
  const dayStart = startOfDayInTz(tz, now);
  const dayEnd = addDays(dayStart, 1);
  if (period === "week") {
    const start = addDays(dayStart, -6);
    const prevStart = addDays(start, -7);
    return { period, days: 7, start, end: dayEnd, prevStart, prevEnd: start, bucketMode: "day" as const };
  }
  if (period === "year") {
    const start = addDays(dayStart, -364);
    const prevStart = addDays(start, -365);
    return { period, days: 365, start, end: dayEnd, prevStart, prevEnd: start, bucketMode: "month" as const };
  }
  const start = addDays(dayStart, -29);
  const prevStart = addDays(start, -30);
  return { period: "month" as const, days: 30, start, end: dayEnd, prevStart, prevEnd: start, bucketMode: "day" as const };
}

function buildAttendanceSeries(orgId: number, tz: string, period: DashboardPeriod, groupIds: number[] | null) {
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const bounds = periodBounds(tz, period, now);
  const gFilter = groupIds && groupIds.length ? `AND s.group_id IN (${groupIds.map(() => "?").join(",")})` : groupIds && groupIds.length === 0 ? "AND 1=0" : "";
  const gParams = groupIds && groupIds.length ? groupIds : [];

  if (bounds.bucketMode === "month") {
    const buckets: { date: string; label: string; sessions: number; present: number; absent: number; late: number; excused: number; rate: number; xp: number }[] = [];
    for (let m = 11; m >= 0; m--) {
      const ref = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
      const next = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 1));
      const label = ref.toLocaleDateString("ru-RU", { month: "short", year: "2-digit", timeZone: "UTC" });
      const row = get<{ sessions: number; present: number; absent: number; late: number; excused: number }>(
        `SELECT COUNT(DISTINCT s.id) AS sessions,
                COALESCE(SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS present,
                COALESCE(SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent,
                COALESCE(SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END), 0) AS late,
                COALESCE(SUM(CASE WHEN a.status = 'EXCUSED' THEN 1 ELSE 0 END), 0) AS excused
         FROM sessions s LEFT JOIN attendance a ON a.session_id = s.id
         WHERE s.org_id = ? AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ? ${gFilter}`,
        orgId,
        ref.toISOString(),
        next.toISOString(),
        ...gParams,
      );
      const xpRow = get<{ xp: number }>(
        `SELECT COALESCE(SUM(x.amount), 0) AS xp FROM xp_transactions x
         WHERE x.org_id = ? AND x.revoked_at IS NULL AND x.compensates_id IS NULL AND x.amount > 0 AND x.created_at >= ? AND x.created_at < ?`,
        orgId,
        ref.toISOString(),
        next.toISOString(),
      );
      const p = row?.present ?? 0;
      const l = row?.late ?? 0;
      const e = row?.excused ?? 0;
      const ab = row?.absent ?? 0;
      const tot = p + l + e + ab;
      buckets.push({
        date: ref.toISOString().slice(0, 7),
        label,
        sessions: row?.sessions ?? 0,
        present: p,
        absent: ab,
        late: l,
        excused: e,
        rate: tot ? Math.round(((p + l + e) / tot) * 100) : 0,
        xp: Number(xpRow?.xp ?? 0),
      });
    }
    return buckets;
  }

  const buckets: { date: string; label: string; sessions: number; present: number; absent: number; late: number; excused: number; rate: number; xp: number }[] = [];
  for (let i = bounds.days - 1; i >= 0; i--) {
    const dStart = addDays(dayStart, -i);
    const dEnd = addDays(dStart, 1);
    const row = get<{ sessions: number; present: number; absent: number; late: number; excused: number }>(
      `SELECT COUNT(DISTINCT s.id) AS sessions,
              COALESCE(SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS present,
              COALESCE(SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent,
              COALESCE(SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END), 0) AS late,
              COALESCE(SUM(CASE WHEN a.status = 'EXCUSED' THEN 1 ELSE 0 END), 0) AS excused
       FROM sessions s LEFT JOIN attendance a ON a.session_id = s.id
       WHERE s.org_id = ? AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ? ${gFilter}`,
      orgId,
      dStart.toISOString(),
      dEnd.toISOString(),
      ...gParams,
    );
    const xpRow = get<{ xp: number }>(
      `SELECT COALESCE(SUM(x.amount), 0) AS xp FROM xp_transactions x
       WHERE x.org_id = ? AND x.revoked_at IS NULL AND x.compensates_id IS NULL AND x.amount > 0 AND x.created_at >= ? AND x.created_at < ?`,
      orgId,
      dStart.toISOString(),
      dEnd.toISOString(),
    );
    const p = row?.present ?? 0;
    const l = row?.late ?? 0;
    const e = row?.excused ?? 0;
    const ab = row?.absent ?? 0;
    const tot = p + l + e + ab;
    buckets.push({
      date: dStart.toISOString().slice(0, 10),
      label: dStart.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", timeZone: tz }),
      sessions: row?.sessions ?? 0,
      present: p,
      absent: ab,
      late: l,
      excused: e,
      rate: tot ? Math.round(((p + l + e) / tot) * 100) : 0,
      xp: Number(xpRow?.xp ?? 0),
    });
  }
  return buckets;
}

export function adminDashboard(orgId: number, filters: DashboardFilters = {}) {
  const period: DashboardPeriod = filters.period === "week" || filters.period === "year" ? filters.period : "month";
  const tz = orgTz(orgId);
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const dayEnd = addDays(dayStart, 1);
  const bounds = periodBounds(tz, period, now);
  const iso = (d: Date) => d.toISOString();

  // Resolve optional group / teacher / branch filters against org_id
  const allGroups = all<{ id: number; name: string; teacher_id: number | null; branch_id: number | null; course_id: number | null; capacity: number }>(
    "SELECT id, name, teacher_id, branch_id, course_id, capacity FROM groups WHERE org_id = ? AND is_active = 1 ORDER BY name",
    orgId,
  );
  let filteredGroups = allGroups;
  if (filters.branchId) filteredGroups = filteredGroups.filter((g) => g.branch_id === filters.branchId);
  if (filters.teacherId) filteredGroups = filteredGroups.filter((g) => g.teacher_id === filters.teacherId);
  if (filters.groupId) filteredGroups = filteredGroups.filter((g) => g.id === filters.groupId);
  const hasGroupScope = Boolean(filters.branchId || filters.teacherId || filters.groupId);
  const scopedGids = filteredGroups.map((g) => g.id);

  const students = get<{ c: number }>("SELECT COUNT(*) AS c FROM students st JOIN users u ON u.id = st.user_id WHERE st.org_id = ? AND u.is_active = 1", orgId)?.c ?? 0;
  const teachers = get<{ c: number }>("SELECT COUNT(*) AS c FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.org_id = ? AND u.is_active = 1", orgId)?.c ?? 0;
  const groups = filteredGroups.length;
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

  const gCond = hasGroupScope ? (scopedGids.length ? `AND s.group_id IN (${scopedGids.map(() => "?").join(",")})` : "AND 1=0") : "";
  const gParams = hasGroupScope && scopedGids.length ? scopedGids : [];

  const attStats = (from: Date, to: Date) =>
    get<{ total: number; attended: number; absent: number; late: number; excused: number; sessions: number }>(
      `SELECT COUNT(a.id) AS total,
              COUNT(DISTINCT s.id) AS sessions,
              COALESCE(SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS attended,
              COALESCE(SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent,
              COALESCE(SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END), 0) AS late,
              COALESCE(SUM(CASE WHEN a.status = 'EXCUSED' THEN 1 ELSE 0 END), 0) AS excused
       FROM sessions s LEFT JOIN attendance a ON a.session_id = s.id
       WHERE s.org_id = ? AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ? ${gCond}`,
      orgId,
      iso(from),
      iso(to),
      ...gParams,
    ) ?? { total: 0, attended: 0, absent: 0, late: 0, excused: 0, sessions: 0 };

  const curAtt = attStats(bounds.start, bounds.end);
  const prevAtt = attStats(bounds.prevStart, bounds.prevEnd);
  const rateOf = (r: { total: number; attended: number; late: number; excused: number }) =>
    r.total ? Math.round(((r.attended + r.late + r.excused) / r.total) * 100) : 0;

  const curXp = Number(
    get<{ xp: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS xp FROM xp_transactions WHERE org_id = ? AND revoked_at IS NULL AND compensates_id IS NULL AND amount > 0 AND created_at >= ? AND created_at < ?",
      orgId,
      iso(bounds.start),
      iso(bounds.end),
    )?.xp ?? 0,
  );
  const prevXp = Number(
    get<{ xp: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS xp FROM xp_transactions WHERE org_id = ? AND revoked_at IS NULL AND compensates_id IS NULL AND amount > 0 AND created_at >= ? AND created_at < ?",
      orgId,
      iso(bounds.prevStart),
      iso(bounds.prevEnd),
    )?.xp ?? 0,
  );

  const newStudents = get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM students st JOIN users u ON u.id = st.user_id WHERE st.org_id = ? AND u.created_at >= ? AND u.created_at < ?",
    orgId,
    iso(bounds.start),
    iso(bounds.end),
  )?.c ?? 0;
  const prevNewStudents = get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM students st JOIN users u ON u.id = st.user_id WHERE st.org_id = ? AND u.created_at >= ? AND u.created_at < ?",
    orgId,
    iso(bounds.prevStart),
    iso(bounds.prevEnd),
  )?.c ?? 0;

  const newRegistrations = get<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE org_id = ? AND created_at >= ?", orgId, addDays(now, -30).toISOString())?.c ?? 0;
  const recentRegistrations = all<{ id: number; full_name: string; role: string; created_at: string }>(
    "SELECT id, full_name, role, created_at FROM users WHERE org_id = ? ORDER BY created_at DESC, id DESC LIMIT 6",
    orgId,
  );
  const recentActions = all<{ id: number; actor_name: string | null; action: string; entity_type: string | null; entity_id: string | null; meta: string | null; created_at: string }>(
    "SELECT id, actor_name, action, entity_type, entity_id, meta, created_at FROM audit_logs WHERE org_id = ? ORDER BY id DESC LIMIT 10",
    orgId,
  ).map((a) => ({ ...a, meta: parseJson<Record<string, unknown>>(a.meta, {}) }));

  const activity = buildAttendanceSeries(orgId, tz, period, hasGroupScope ? scopedGids : null);

  // Progress distribution across levels.
  const levels = getLevels(orgId);
  const xpRows = all<{ user_id: number; xp: number }>(
    `SELECT u.id AS user_id, COALESCE((SELECT SUM(x.amount) FROM xp_transactions x WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.compensates_id IS NULL), 0) AS xp
     FROM students s JOIN users u ON u.id = s.user_id WHERE s.org_id = ? AND u.is_active = 1`,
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

  // Group distribution & load
  const groupDistribution = all<{ id: number; name: string; capacity: number; members: number; course: string | null }>(
    `SELECT g.id, g.name, g.capacity, c.title AS course,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id
     WHERE g.org_id = ? AND g.is_active = 1 ORDER BY members DESC, g.name LIMIT 10`,
    orgId,
  );

  // Course popularity
  const coursePopularity = all<{ id: number; title: string; color: string; groups: number; students: number }>(
    `SELECT c.id, c.title, c.color,
            (SELECT COUNT(*) FROM groups g WHERE g.course_id = c.id AND g.is_active = 1) AS groups,
            (SELECT COUNT(DISTINCT gm.student_id) FROM groups g JOIN group_members gm ON gm.group_id = g.id WHERE g.course_id = c.id AND g.is_active = 1) AS students
     FROM courses c WHERE c.org_id = ? AND c.is_published = 1 ORDER BY students DESC, c.title LIMIT 8`,
    orgId,
  );

  // Teacher activity in period
  const teacherActivity = all<{ id: number; name: string; groups: number; sessions: number; reviewed: number }>(
    `SELECT t.id, u.full_name AS name,
            (SELECT COUNT(*) FROM groups g WHERE g.teacher_id = t.id AND g.is_active = 1) AS groups,
            (SELECT COUNT(*) FROM sessions s WHERE s.teacher_id = t.id AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ?) AS sessions,
            (SELECT COUNT(*) FROM assignment_submissions sub WHERE sub.reviewed_by = u.id AND sub.reviewed_at >= ? AND sub.reviewed_at < ?) AS reviewed
     FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.org_id = ? AND u.is_active = 1 ORDER BY sessions DESC, reviewed DESC LIMIT 8`,
    iso(bounds.start),
    iso(bounds.end),
    iso(bounds.start),
    iso(bounds.end),
    orgId,
  );

  // Branch stats
  const branchStats = all<{ id: number; name: string; students: number; groups: number; present: number; total: number }>(
    `SELECT b.id, b.name,
            (SELECT COUNT(*) FROM users u WHERE u.branch_id = b.id AND u.role = 'STUDENT' AND u.is_active = 1) AS students,
            (SELECT COUNT(*) FROM groups g WHERE g.branch_id = b.id AND g.is_active = 1) AS groups,
            (SELECT COALESCE(SUM(CASE WHEN a.status IN ('PRESENT','LATE','EXCUSED') THEN 1 ELSE 0 END), 0)
             FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
             WHERE g.branch_id = b.id AND s.starts_at >= ? AND s.starts_at < ? AND s.status != 'CANCELLED') AS present,
            (SELECT COUNT(*)
             FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
             WHERE g.branch_id = b.id AND s.starts_at >= ? AND s.starts_at < ? AND s.status != 'CANCELLED') AS total
     FROM branches b WHERE b.org_id = ? ORDER BY b.name`,
    iso(bounds.start),
    iso(bounds.end),
    iso(bounds.start),
    iso(bounds.end),
    orgId,
  ).map((b) => ({
    ...b,
    attendanceRate: b.total ? Math.round((b.present / b.total) * 100) : 0,
  }));

  // Assignment performance
  const assignmentPerf = get<{ total: number; submitted: number; reviewed: number; avgScore: number | null }>(
    `SELECT (SELECT COUNT(*) FROM assignments WHERE org_id = ? AND is_published = 1) AS total,
            (SELECT COUNT(*) FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE a.org_id = ?) AS submitted,
            (SELECT COUNT(*) FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE a.org_id = ? AND sub.status = 'REVIEWED') AS reviewed,
            (SELECT ROUND(AVG(sub.score)) FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE a.org_id = ? AND sub.score IS NOT NULL) AS avgScore`,
    orgId,
    orgId,
    orgId,
    orgId,
  ) ?? { total: 0, submitted: 0, reviewed: 0, avgScore: null };

  const upcoming = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; teacher: string | null; course_color: string | null; course: string | null }>(
    `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, tu.full_name AS teacher, c.color AS course_color, c.title AS course
     FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN users tu ON tu.id = (SELECT user_id FROM teachers WHERE id = sc.teacher_id)
     LEFT JOIN courses c ON c.id = g.course_id
     WHERE sc.org_id = ? AND sc.starts_at >= ? AND sc.status != 'CANCELLED' ORDER BY sc.starts_at ASC LIMIT 8`,
    orgId,
    now.toISOString(),
  );

  const filterBranches = all<{ id: number; name: string }>("SELECT id, name FROM branches WHERE org_id = ? ORDER BY name", orgId);
  const filterTeachers = all<{ id: number; name: string }>(
    "SELECT t.id, u.full_name AS name FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.org_id = ? AND u.is_active = 1 ORDER BY u.full_name",
    orgId,
  );
  const filterGroups = allGroups.map((g) => ({ id: g.id, name: g.name }));

  const curRate = rateOf(curAtt);
  const prevRate = rateOf(prevAtt);

  return {
    timezone: tz,
    period,
    totals: { students, teachers, groups, activeCourses },
    today: { ...today, marked: todayMarked, sessions: todaySessions, expected: todayExpected },
    attendance: {
      total: curAtt.total,
      attended: curAtt.attended + curAtt.late,
      present: curAtt.attended,
      absent: curAtt.absent,
      late: curAtt.late,
      excused: curAtt.excused,
      rate: curRate,
    },
    periodCompare: {
      attendanceRate: { current: curRate, previous: prevRate, delta: curRate - prevRate },
      sessions: { current: curAtt.sessions, previous: prevAtt.sessions, delta: curAtt.sessions - prevAtt.sessions },
      xpAwarded: { current: curXp, previous: prevXp, delta: curXp - prevXp },
      newStudents: { current: newStudents, previous: prevNewStudents, delta: newStudents - prevNewStudents },
    },
    absenceBreakdown: [
      { key: "ABSENT", label: "Пропуски", value: curAtt.absent },
      { key: "LATE", label: "Опоздания", value: curAtt.late },
      { key: "EXCUSED", label: "Уважительные", value: curAtt.excused },
    ],
    groupDistribution,
    coursePopularity,
    teacherActivity,
    branchStats,
    assignmentPerf,
    newRegistrations,
    recentRegistrations,
    recentActions,
    activity,
    progress: { byLevel: progressByLevel, avgXp, achievementsAwarded, totalXp },
    upcoming,
    filtersMeta: { branches: filterBranches, teachers: filterTeachers, groups: filterGroups },
  };
}

export function teacherDashboard(user: SessionUser, filters: DashboardFilters = {}) {
  const t = teacherOf(user.id);
  const period: DashboardPeriod = filters.period === "week" || filters.period === "year" ? filters.period : "month";
  if (!t) {
    return {
      period,
      groups: [],
      today: [],
      upcoming: [],
      pending: [],
      counts: { groups: 0, students: 0, pending: 0 },
      attendanceDynamics: [],
      groupAttendance: [],
      assignmentResults: [],
      atRiskStudents: [],
      sessionComparison: [],
      topicProgress: [],
    };
  }
  const tz = orgTz(t.org_id);
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const dayEnd = addDays(dayStart, 1);
  const bounds = periodBounds(tz, period, now);

  const groups = all<{ id: number; name: string; capacity: number; course: string | null; course_id: number | null; course_color: string | null; members: number; branch: string | null }>(
    `SELECT g.id, g.name, g.capacity, c.title AS course, g.course_id, c.color AS course_color, b.name AS branch,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
     FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN branches b ON b.id = g.branch_id
     WHERE g.teacher_id = ? AND g.is_active = 1 ORDER BY g.name`,
    t.id,
  );
  const activeGroups = filters.groupId ? groups.filter((g) => g.id === filters.groupId) : groups;
  const gids = activeGroups.map((g) => g.id);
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

  const attendanceDynamics = gids.length ? buildAttendanceSeries(t.org_id, tz, period, gids) : [];

  const groupAttendance = activeGroups.map((g) => {
    const r = get<{ total: number; ok: number; sessions: number }>(
      `SELECT COUNT(a.id) AS total,
              COALESCE(SUM(CASE WHEN a.status IN ('PRESENT','LATE','EXCUSED') THEN 1 ELSE 0 END), 0) AS ok,
              COUNT(DISTINCT s.id) AS sessions
       FROM sessions s LEFT JOIN attendance a ON a.session_id = s.id
       WHERE s.group_id = ? AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ?`,
      g.id,
      bounds.start.toISOString(),
      bounds.end.toISOString(),
    ) ?? { total: 0, ok: 0, sessions: 0 };
    return {
      groupId: g.id,
      name: g.name,
      members: g.members,
      sessions: r.sessions,
      rate: r.total ? Math.round((r.ok / r.total) * 100) : 0,
    };
  });

  const assignmentResults = gids.length
    ? all<{ id: number; title: string; group_name: string; submitted: number; reviewed: number; avg_score: number | null }>(
        `SELECT a.id, a.title, g.name AS group_name,
                (SELECT COUNT(*) FROM assignment_submissions sub WHERE sub.assignment_id = a.id) AS submitted,
                (SELECT COUNT(*) FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.status = 'REVIEWED') AS reviewed,
                (SELECT ROUND(AVG(sub.score)) FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.score IS NOT NULL) AS avg_score
         FROM assignments a JOIN groups g ON g.id = a.group_id
         WHERE a.group_id IN (${ph}) AND a.is_published = 1 ORDER BY a.created_at DESC LIMIT 6`,
        ...gids,
      )
    : [];

  const atRiskStudents = gids.length
    ? all<{ student_id: number; full_name: string; group_name: string; total: number; ok: number; absent: number; overdue_unsubmitted: number }>(
        `SELECT st.id AS student_id, u.full_name, g.name AS group_name,
                (SELECT COUNT(*) FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_id = st.id AND s.group_id = g.id AND s.status != 'CANCELLED') AS total,
                (SELECT COUNT(*) FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_id = st.id AND s.group_id = g.id AND s.status != 'CANCELLED' AND a.status IN ('PRESENT','LATE','EXCUSED')) AS ok,
                (SELECT COUNT(*) FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_id = st.id AND s.group_id = g.id AND s.status != 'CANCELLED' AND a.status = 'ABSENT') AS absent,
                (SELECT COUNT(*) FROM assignments asg WHERE asg.group_id = g.id AND asg.is_published = 1 AND asg.due_at IS NOT NULL AND asg.due_at < ?
                  AND NOT EXISTS (SELECT 1 FROM assignment_submissions sub WHERE sub.assignment_id = asg.id AND sub.student_id = st.id)) AS overdue_unsubmitted
         FROM group_members gm JOIN groups g ON g.id = gm.group_id JOIN students st ON st.id = gm.student_id JOIN users u ON u.id = st.user_id
         WHERE gm.group_id IN (${ph}) AND u.is_active = 1`,
        now.toISOString(),
        ...gids,
      )
        .map((r) => ({ ...r, rate: r.total ? Math.round((r.ok / r.total) * 100) : 100 }))
        .filter((r) => r.absent >= 2 || (r.total >= 2 && r.rate < 75) || r.overdue_unsubmitted >= 1)
        .sort((a, b) => a.rate - b.rate || b.absent - a.absent)
        .slice(0, 8)
    : [];

  const sessionComparison = gids.length
    ? all<{ id: number; starts_at: string; group_name: string; topic: string | null; present: number; late: number; absent: number }>(
        `SELECT s.id, s.starts_at, g.name AS group_name, s.topic,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'PRESENT') AS present,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'LATE') AS late,
                (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'ABSENT') AS absent
         FROM sessions s JOIN groups g ON g.id = s.group_id
         WHERE s.group_id IN (${ph}) AND s.status != 'CANCELLED' ORDER BY s.starts_at DESC LIMIT 6`,
        ...gids,
      )
        .reverse()
        .map((s) => ({
          ...s,
          label: new Date(s.starts_at).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", timeZone: tz }),
        }))
    : [];

  const topicProgress = activeGroups
    .filter((g) => g.course_id)
    .map((g) => {
      const modules = get<{ c: number }>("SELECT COUNT(*) AS c FROM course_modules WHERE course_id = ?", g.course_id)?.c ?? 0;
      const completed = get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM module_completions mc JOIN course_modules m ON m.id = mc.module_id
         JOIN group_members gm ON gm.student_id = mc.student_id AND gm.group_id = ?
         WHERE m.course_id = ?`,
        g.id,
        g.course_id,
      )?.c ?? 0;
      const maxTotal = modules * Math.max(1, g.members);
      return {
        groupId: g.id,
        groupName: g.name,
        course: g.course,
        modules,
        completed,
        percent: maxTotal ? Math.min(100, Math.round((completed / maxTotal) * 100)) : 0,
      };
    });

  return {
    timezone: tz,
    period,
    groups,
    today,
    upcoming,
    pending,
    counts: { groups: activeGroups.length, students, pending: pendingCount },
    attendanceDynamics,
    groupAttendance,
    assignmentResults,
    atRiskStudents,
    sessionComparison,
    topicProgress,
  };
}

export interface StudentGroupProgress {
  groupId: number;
  courseId: number | null;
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
       FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_id = ? AND s.group_id = ? AND s.status != 'CANCELLED'`,
      studentId,
      g.id,
    );
    const progress = modulesTotal ? Math.min(100, Math.round((modulesDone / modulesTotal) * 100)) : 0;
    return {
      groupId: g.id,
      courseId: g.course_id,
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

function studentXpSeries(userId: number, tz: string, period: DashboardPeriod) {
  const now = new Date();
  const dayStart = startOfDayInTz(tz, now);
  const days = period === "week" ? 7 : period === "year" ? 30 : 14;
  const out: { date: string; label: string; xp: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dStart = addDays(dayStart, -i);
    const dEnd = addDays(dStart, 1);
    const xp = Number(
      get<{ xp: number }>(
        "SELECT COALESCE(SUM(amount), 0) AS xp FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL AND amount > 0 AND created_at >= ? AND created_at < ?",
        userId,
        dStart.toISOString(),
        dEnd.toISOString(),
      )?.xp ?? 0,
    );
    out.push({
      date: dStart.toISOString().slice(0, 10),
      label: dStart.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", timeZone: tz }),
      xp,
    });
  }
  return out;
}

export function studentDashboard(user: SessionUser, filters: DashboardFilters = {}) {
  const s = studentOf(user.id);
  if (!s) return null;
  const period: DashboardPeriod = filters.period === "week" || filters.period === "year" ? filters.period : "month";
  const orgId = s.org_id;
  const tz = orgTz(orgId);
  const level = computeLevelState(user.id, orgId);
  const stats = getStudentStats(s.id, orgId);
  const achievements = studentAchievements(s.id);
  const recentXp = all<{ id: number; amount: number; reason: string; source_type: string; created_at: string }>(
    "SELECT id, amount, reason, source_type, created_at FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL ORDER BY id DESC LIMIT 8",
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
  const levelHistory = all<{ level: number; name: string; created_at: string }>(
    `SELECT lh.level, COALESCE(l.name, 'Уровень ' || lh.level) AS name, lh.created_at
     FROM level_history lh LEFT JOIN levels l ON l.org_id = ? AND l.level = lh.level
     WHERE lh.user_id = ? ORDER BY lh.level ASC`,
    orgId,
    user.id,
  );
  const assignmentSummary = gids.length
    ? get<{ total: number; submitted: number; reviewed: number }>(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN sub.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS submitted,
                COALESCE(SUM(CASE WHEN sub.status = 'REVIEWED' THEN 1 ELSE 0 END), 0) AS reviewed
         FROM assignments a LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
         WHERE a.group_id IN (${ph}) AND a.is_published = 1`,
        s.id,
        ...gids,
      ) ?? { total: 0, submitted: 0, reviewed: 0 }
    : { total: 0, submitted: 0, reviewed: 0 };

  const portfolio = get<{ slug: string; is_public: number }>("SELECT slug, is_public FROM portfolios WHERE student_id = ?", s.id);
  return {
    studentId: s.id,
    timezone: tz,
    period,
    level,
    stats,
    achievements: achievements.slice(0, 6),
    achievementsTotal: achievements.length,
    recentXp,
    xpSeries: studentXpSeries(user.id, tz, period),
    levelHistory,
    assignmentSummary,
    upcoming,
    assignments,
    groupProgress: studentGroupProgress(s.id),
    portfolio: portfolio ?? null,
  };
}

export function parentDashboard(user: SessionUser, filters: DashboardFilters = {}) {
  const p = parentOf(user.id);
  const period: DashboardPeriod = filters.period === "week" || filters.period === "year" ? filters.period : "month";
  if (!p) return { timezone: "UTC", period, children: [] };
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
           ORDER BY sc.starts_at ASC LIMIT 4`,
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
       WHERE a.is_published = 1 AND (sub.id IS NULL OR sub.status = 'RETURNED') ORDER BY (a.due_at IS NULL), a.due_at ASC LIMIT 5`,
      k.id,
    );
    return {
      studentId: k.id,
      name: k.full_name,
      level,
      stats,
      upcoming,
      recentXp,
      xpSeries: studentXpSeries(k.user_id, tz, period),
      recentAttendance,
      feedback,
      achievements: ach.slice(0, 4),
      achievementsTotal: ach.length,
      assignments,
      groupProgress: studentGroupProgress(k.id),
    };
  });
  return { timezone: tz, period, children };
}
