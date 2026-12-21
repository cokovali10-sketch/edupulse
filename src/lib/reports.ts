import { all, get } from "./db";
import { badRequest, forbidden } from "./api";
import { isAdmin, teacherOf, teacherGroupIds } from "./access";
import { ymdInTz } from "./time";
import { ATTENDANCE_LABELS, type AttendanceStatus } from "./attendance";
import type { SessionUser } from "./auth";

export interface ResolvedReportScope {
  orgId: number;
  tz: string;
  fromIso: string;
  toIso: string;
  groupIds: number[];
  isStaff: boolean;
  canExport: boolean;
}

export function resolveReportScope(user: SessionUser, orgId: number, url: URL): ResolvedReportScope {
  const now = new Date();
  const defaultFrom = new Date(now.getTime() - 29 * 86400_000);
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = fromRaw && !Number.isNaN(Date.parse(fromRaw)) ? new Date(fromRaw) : defaultFrom;
  const to = toRaw && !Number.isNaN(Date.parse(toRaw)) ? new Date(toRaw) : now;
  if (to.getTime() <= from.getTime()) throw badRequest("Дата окончания должна быть позже даты начала");
  if (to.getTime() - from.getTime() > 370 * 86400_000) throw badRequest("Период отчёта не может превышать 370 дней");
  const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
  const groupId = Number(url.searchParams.get("groupId")) || null;
  const teacherId = Number(url.searchParams.get("teacherId")) || null;
  let groupIds: number[];
  const staff = isAdmin(user) || user.role === "TEACHER";
  if (!staff) throw forbidden("Отчёты доступны только сотрудникам центра");
  if (isAdmin(user)) {
    if (groupId) {
      const g = get<{ id: number; org_id: number; teacher_id: number | null }>("SELECT id, org_id, teacher_id FROM groups WHERE id = ?", groupId);
      if (!g || g.org_id !== orgId) throw badRequest("Группа не найдена в этом центре");
      if (teacherId && g.teacher_id !== teacherId) groupIds = [];
      else groupIds = [g.id];
    } else if (teacherId) {
      const t = get<{ id: number; org_id: number }>("SELECT id, org_id FROM teachers WHERE id = ?", teacherId);
      if (!t || t.org_id !== orgId) throw badRequest("Преподаватель не найден в этом центре");
      groupIds = all<{ id: number }>("SELECT id FROM groups WHERE org_id = ? AND teacher_id = ?", orgId, teacherId).map((g) => g.id);
    } else {
      groupIds = all<{ id: number }>("SELECT id FROM groups WHERE org_id = ?", orgId).map((g) => g.id);
    }
  } else {
    const t = teacherOf(user.id);
    const own = t ? teacherGroupIds(t.id) : [];
    if (groupId) {
      if (!own.includes(groupId)) throw forbidden("Группа не назначена вам");
      groupIds = [groupId];
    } else groupIds = own;
  }
  return {
    orgId,
    tz,
    fromIso: from.toISOString(),
    toIso: to.toISOString(),
    groupIds,
    isStaff: staff,
    canExport: true,
  };
}

function ph(n: number) {
  return Array.from({ length: n }, () => "?").join(",");
}

export interface AttendanceDetailRow {
  attendance_id: number;
  status: AttendanceStatus;
  note: string | null;
  session_id: number;
  starts_at: string;
  topic: string | null;
  group_id: number;
  group_name: string;
  student_id: number;
  student_name: string;
  student_email: string;
}

export function attendanceDetails(scope: ResolvedReportScope): AttendanceDetailRow[] {
  if (scope.groupIds.length === 0) return [];
  return all<AttendanceDetailRow>(
    `SELECT a.id AS attendance_id, a.status, a.note, s.id AS session_id, s.starts_at, s.topic,
            g.id AS group_id, g.name AS group_name, st.id AS student_id, u.full_name AS student_name, u.email AS student_email
     FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
     JOIN students st ON st.id = a.student_id JOIN users u ON u.id = st.user_id
     WHERE s.org_id = ? AND s.status != 'CANCELLED' AND s.starts_at >= ? AND s.starts_at < ? AND g.id IN (${ph(scope.groupIds.length)})
     ORDER BY s.starts_at DESC, u.full_name COLLATE NOCASE`,
    scope.orgId,
    scope.fromIso,
    scope.toIso,
    ...scope.groupIds,
  );
}

export interface ScopeMember {
  student_id: number;
  user_id: number;
  full_name: string;
  email: string;
  grade: string | null;
  groups: string | null;
}

export function scopeMembers(scope: ResolvedReportScope): ScopeMember[] {
  if (scope.groupIds.length === 0) return [];
  return all<ScopeMember>(
    `SELECT st.id AS student_id, u.id AS user_id, u.full_name, u.email, st.grade,
            (SELECT GROUP_CONCAT(g2.name, ', ') FROM group_members gm2 JOIN groups g2 ON g2.id = gm2.group_id WHERE gm2.student_id = st.id) AS groups
     FROM students st JOIN users u ON u.id = st.user_id
     WHERE st.id IN (SELECT DISTINCT gm.student_id FROM group_members gm WHERE gm.group_id IN (${ph(scope.groupIds.length)}))
     ORDER BY u.full_name COLLATE NOCASE`,
    ...scope.groupIds,
  );
}

export interface XpDetailRow {
  id: number;
  user_id: number;
  person_name: string;
  amount: number;
  reason: string;
  source_type: string;
  created_at: string;
}

export function xpDetails(scope: ResolvedReportScope, memberUserIds?: number[]): XpDetailRow[] {
  if (scope.groupIds.length === 0) return [];
  const members = scopeMembers(scope);
  const ids = new Set((memberUserIds ?? members.map((m) => m.user_id)));
  if (ids.size === 0) return [];
  const uidList = [...ids];
  return all<XpDetailRow>(
    `SELECT x.id, x.user_id, u.full_name AS person_name, x.amount, x.reason, x.source_type, x.created_at
     FROM xp_transactions x JOIN users u ON u.id = x.user_id
     WHERE x.org_id = ? AND x.created_at >= ? AND x.created_at < ? AND x.revoked_at IS NULL AND x.compensates_id IS NULL
       AND x.user_id IN (${ph(uidList.length)})
     ORDER BY x.created_at DESC, x.id DESC`,
    scope.orgId,
    scope.fromIso,
    scope.toIso,
    ...uidList,
  );
}

export function rateOf(present: number, late: number, excused: number, total: number): number {
  return total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;
}

export function buildOverview(scope: ResolvedReportScope) {
  const details = attendanceDetails(scope);
  const members = scopeMembers(scope);
  const xp = xpDetails(scope, members.map((m) => m.user_id));
  const groups = scope.groupIds.length
    ? all<{ id: number; name: string; teacher: string | null; course: string | null; members: number }>(
        `SELECT g.id, g.name, tu.full_name AS teacher, c.title AS course,
                (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
         FROM groups g LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
         LEFT JOIN courses c ON c.id = g.course_id WHERE g.id IN (${ph(scope.groupIds.length)}) ORDER BY g.name`,
        ...scope.groupIds,
      )
    : [];

  const totals = { total: details.length, present: 0, late: 0, absent: 0, excused: 0, rate: 0 };
  const byGroupMap = new Map<number, { groupId: number; group: string; teacher: string | null; course: string | null; members: number; sessions: Set<number>; total: number; present: number; late: number; absent: number; excused: number }>();
  for (const g of groups) {
    byGroupMap.set(g.id, { groupId: g.id, group: g.name, teacher: g.teacher, course: g.course, members: g.members, sessions: new Set(), total: 0, present: 0, late: 0, absent: 0, excused: 0 });
  }
  const byStudentMap = new Map<number, { studentId: number; userId: number; name: string; email: string; grade: string | null; groups: string | null; total: number; present: number; late: number; absent: number; excused: number; xp: number }>();
  for (const m of members) {
    byStudentMap.set(m.student_id, { studentId: m.student_id, userId: m.user_id, name: m.full_name, email: m.email, grade: m.grade, groups: m.groups, total: 0, present: 0, late: 0, absent: 0, excused: 0, xp: 0 });
  }
  for (const d of details) {
    totals.total += 0;
    if (d.status === "PRESENT") totals.present++;
    else if (d.status === "LATE") totals.late++;
    else if (d.status === "ABSENT") totals.absent++;
    else if (d.status === "EXCUSED") totals.excused++;
    const g = byGroupMap.get(d.group_id);
    if (g) {
      g.sessions.add(d.session_id);
      g.total++;
      if (d.status === "PRESENT") g.present++;
      else if (d.status === "LATE") g.late++;
      else if (d.status === "ABSENT") g.absent++;
      else if (d.status === "EXCUSED") g.excused++;
    }
    const st = byStudentMap.get(d.student_id);
    if (st) {
      st.total++;
      if (d.status === "PRESENT") st.present++;
      else if (d.status === "LATE") st.late++;
      else if (d.status === "ABSENT") st.absent++;
      else if (d.status === "EXCUSED") st.excused++;
    }
  }
  totals.total = details.length;
  totals.rate = rateOf(totals.present, totals.late, totals.excused, totals.total);

  const xpBySource = new Map<string, { source: string; amount: number; count: number }>();
  for (const x of xp) {
    if (x.amount <= 0) continue;
    const cur = xpBySource.get(x.source_type) ?? { source: x.source_type, amount: 0, count: 0 };
    cur.amount += x.amount;
    cur.count++;
    xpBySource.set(x.source_type, cur);
    const st = byStudentMap.get(members.find((m) => m.user_id === x.user_id)?.student_id ?? -1);
    if (st) st.xp += x.amount;
  }

  const byGroup = [...byGroupMap.values()].map((g) => ({
    groupId: g.groupId,
    group: g.group,
    teacher: g.teacher,
    course: g.course,
    members: g.members,
    sessions: g.sessions.size,
    total: g.total,
    present: g.present,
    late: g.late,
    absent: g.absent,
    excused: g.excused,
    rate: rateOf(g.present, g.late, g.excused, g.total),
  }));
  const byStudent = [...byStudentMap.values()]
    .map((s) => ({ ...s, rate: rateOf(s.present, s.late, s.excused, s.total) }))
    .sort((a, b) => a.rate - b.rate || b.absent - a.absent || a.name.localeCompare(b.name, "ru"));

  // Daily trend (each local day in the period).
  const trendMap = new Map<string, { date: string; present: number; late: number; absent: number; excused: number }>();
  const startDay = new Date(scope.fromIso);
  const days = Math.min(120, Math.max(1, Math.ceil((new Date(scope.toIso).getTime() - startDay.getTime()) / 86400_000)));
  for (let i = 0; i < days; i++) {
    const d = new Date(startDay.getTime() + i * 86400_000);
    const key = ymdInTz(scope.tz, d);
    if (!trendMap.has(key)) trendMap.set(key, { date: key, present: 0, late: 0, absent: 0, excused: 0 });
  }
  for (const d of details) {
    const key = ymdInTz(scope.tz, new Date(d.starts_at));
    const row = trendMap.get(key);
    if (row) row[d.status.toLowerCase() as "present" | "late" | "absent" | "excused"]++;
  }
  const trend = [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const dbTeachers = scope.groupIds.length
    ? all<{ id: number; full_name: string; email: string; specialization: string | null }>(
        `SELECT DISTINCT t.id, u.full_name, u.email, t.specialization FROM groups g JOIN teachers t ON t.id = g.teacher_id JOIN users u ON u.id = t.user_id
         WHERE g.id IN (${ph(scope.groupIds.length)}) ORDER BY u.full_name`,
        ...scope.groupIds,
      )
    : [];
  const teachers = dbTeachers.map((t) => {
    const tg = byGroup.filter((g) => {
      const row = byGroupMap.get(g.groupId);
      const owns = groups.find((x) => x.id === g.groupId)?.teacher === t.full_name;
      return owns && row;
    });
    const total = tg.reduce((a, g) => a + g.total, 0);
    const present = tg.reduce((a, g) => a + g.present, 0);
    const late = tg.reduce((a, g) => a + g.late, 0);
    const excused = tg.reduce((a, g) => a + g.excused, 0);
    const groupIdsOfTeacher = groups.filter((g) => g.teacher === t.full_name).map((g) => g.id);
    const studentCount = groupIdsOfTeacher.length
      ? get<{ c: number }>(`SELECT COUNT(DISTINCT student_id) AS c FROM group_members WHERE group_id IN (${ph(groupIdsOfTeacher.length)})`, ...groupIdsOfTeacher)?.c ?? 0
      : 0;
    return {
      id: t.id,
      teacher: t.full_name,
      email: t.email,
      specialization: t.specialization,
      groups: groupIdsOfTeacher.length,
      students: studentCount,
      sessions: groupIdsOfTeacher.reduce((a, id) => a + (byGroupMap.get(id)?.sessions.size ?? 0), 0),
      total,
      average: rateOf(present, late, excused, total),
    };
  });

  const allSessions = details.length ? new Set(details.map((d) => d.session_id)).size : 0;
  return {
    period: { from: scope.fromIso, to: scope.toIso, timezone: scope.tz, groupIds: scope.groupIds },
    summary: {
      ...totals,
      sessions: allSessions,
      students: members.length,
      groups: groups.length,
      teachers: teachers.length,
      xpAwarded: xp.filter((x) => x.amount > 0).reduce((a, x) => a + x.amount, 0),
    },
    byGroup,
    byStudent,
    teachers,
    trend,
    xpBySource: [...xpBySource.values()].sort((a, b) => b.amount - a.amount),
  };
}

export interface ExportTable {
  sheet: string;
  columns: { header: string; key: string; width?: number }[];
  rows: Record<string, string | number | null>[];
}

const SOURCE_LABELS: Record<string, string> = {
  attendance: "Посещаемость",
  assignment: "Задания",
  module: "Модули",
  project: "Проекты",
  achievement: "Достижения",
  manual: "Ручное начисление",
  adjustment: "Корректировка",
  correction: "Корректировка",
};

export function fmtDateTime(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function buildExportTable(scope: ResolvedReportScope, type: string): ExportTable {
  const tz = scope.tz;
  const details = attendanceDetails(scope);
  const overview = buildOverview(scope);
  if (type === "attendance") {
    return {
      sheet: "Посещаемость",
      columns: [
        { header: "Дата и время", key: "when", width: 20 },
        { header: "Группа", key: "group", width: 20 },
        { header: "Ученик", key: "student", width: 28 },
        { header: "Статус", key: "status", width: 22 },
        { header: "Тема занятия", key: "topic", width: 28 },
        { header: "Комментарий", key: "note", width: 30 },
      ],
      rows: details.map((d) => ({
        when: fmtDateTime(d.starts_at, tz),
        group: d.group_name,
        student: d.student_name,
        status: ATTENDANCE_LABELS[d.status] ?? d.status,
        topic: d.topic ?? "",
        note: d.note ?? "",
      })),
    };
  }
  if (type === "students") {
    return {
      sheet: "Ученики",
      columns: [
        { header: "Ученик", key: "name", width: 28 },
        { header: "Email", key: "email", width: 28 },
        { header: "Класс / группа обучения", key: "grade", width: 20 },
        { header: "Группы", key: "groups", width: 28 },
        { header: "Посещаемость, %", key: "rate", width: 16 },
        { header: "Пропусков", key: "absent", width: 12 },
        { header: "Опозданий", key: "late", width: 12 },
        { header: "Уважительных", key: "excused", width: 14 },
        { header: "XP за период", key: "xp", width: 14 },
      ],
      rows: overview.byStudent.map((s) => ({
        name: s.name,
        email: s.email,
        grade: s.grade ?? "",
        groups: s.groups ?? "",
        rate: s.rate,
        absent: s.absent,
        late: s.late,
        excused: s.excused,
        xp: s.xp,
      })),
    };
  }
  if (type === "xp") {
    const xp = xpDetails(scope);
    return {
      sheet: "XP",
      columns: [
        { header: "Дата", key: "when", width: 20 },
        { header: "Пользователь", key: "person", width: 28 },
        { header: "XP", key: "amount", width: 10 },
        { header: "Источник", key: "source", width: 20 },
        { header: "Причина", key: "reason", width: 44 },
      ],
      rows: xp.map((x) => ({
        when: fmtDateTime(x.created_at, tz),
        person: x.person_name,
        amount: x.amount,
        source: SOURCE_LABELS[x.source_type] ?? x.source_type,
        reason: x.reason,
      })),
    };
  }
  if (type === "teachers") {
    return {
      sheet: "Преподаватели",
      columns: [
        { header: "Преподаватель", key: "teacher", width: 28 },
        { header: "Email", key: "email", width: 28 },
        { header: "Специализация", key: "spec", width: 24 },
        { header: "Групп", key: "groups", width: 10 },
        { header: "Учеников", key: "students", width: 12 },
        { header: "Проведено занятий", key: "sessions", width: 18 },
        { header: "Посещаемость, %", key: "average", width: 16 },
      ],
      rows: overview.teachers.map((t) => ({
        teacher: t.teacher,
        email: t.email,
        spec: t.specialization ?? "",
        groups: t.groups,
        students: t.students,
        sessions: t.sessions,
        average: t.average,
      })),
    };
  }
  if (type === "groups") {
    return {
      sheet: "Группы",
      columns: [
        { header: "Группа", key: "group", width: 24 },
        { header: "Курс", key: "course", width: 24 },
        { header: "Преподаватель", key: "teacher", width: 26 },
        { header: "Учеников", key: "members", width: 12 },
        { header: "Проведено занятий", key: "sessions", width: 18 },
        { header: "Отметок", key: "total", width: 10 },
        { header: "Пропусков", key: "absent", width: 12 },
        { header: "Посещаемость, %", key: "rate", width: 16 },
      ],
      rows: overview.byGroup.map((g) => ({
        group: g.group,
        course: g.course ?? "",
        teacher: g.teacher ?? "",
        members: g.members,
        sessions: g.sessions,
        total: g.total,
        absent: g.absent,
        rate: g.rate,
      })),
    };
  }
  throw badRequest("Неизвестный тип отчёта. Доступны: attendance, students, xp, teachers, groups");
}
