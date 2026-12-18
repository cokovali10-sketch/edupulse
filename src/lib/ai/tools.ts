import { all, get, parseJson } from "../db";
import { isAdmin, assertStudentAccess, assertGroupAccess, teacherOf, parentOf, childrenOfParent, studentOf, accessibleStudentIds, teacherGroupIds, studentGroupIds } from "../access";
import { getOrgSettings, DEFAULT_SETTINGS } from "../settings";
import { getStudentStats, studentAchievements, computeLevelState } from "../gamification";
import { ATTENDANCE_LABELS, type AttendanceStatus } from "../attendance";
import { get as getRow } from "../db";
import type { SessionUser } from "../auth";

/**
 * AI tools: strictly typed backend functions. The LLM never touches SQL directly —
 * it can only call these functions, each of which enforces the caller's RBAC scope.
 */

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (user: SessionUser, args: Record<string, unknown>) => Promise<unknown> | unknown;
}

const orgTimezoneCache = new Map<number, string>();
function orgTz(orgId: number): string {
  if (orgTimezoneCache.has(orgId)) return orgTimezoneCache.get(orgId)!;
  const row = getRow<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId);
  const tz = row?.timezone || "UTC";
  orgTimezoneCache.set(orgId, tz);
  return tz;
}

function fmtDate(iso: string, orgId: number): string {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: orgTz(orgId),
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

class ToolError extends Error {}

function fail(message: string): never {
  throw new ToolError(message);
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Resolves which student the caller is asking about, enforcing access. */
function resolveStudentId(user: SessionUser, args: Record<string, unknown>): number {
  const requested = num(args.studentId);
  if (user.role === "STUDENT") {
    const own = studentOf(user.id);
    if (!own) fail("Профиль ученика не найден");
    if (requested && requested !== own.id) fail("Ученик может запрашивать только собственные данные");
    return own.id;
  }
  if (user.role === "PARENT") {
    const kids = childrenOfParent(user.id);
    if (kids.length === 0) fail("К вам не привязан ни один ученик");
    if (requested) {
      if (!kids.some((k) => k.id === requested)) fail("Этот ученик не привязан к вашему аккаунту");
      return requested;
    }
    if (kids.length === 1) return kids[0].id;
    fail(`У вас несколько детей. Укажите studentId: ${kids.map((k) => `${k.full_name} — ${k.id}`).join("; ")}`);
  }
  if (!requested) {
    if (user.role === "TEACHER") {
      const t = teacherOf(user.id);
      const list = t
        ? all<{ id: number; full_name: string }>(
            `SELECT DISTINCT s.id, u.full_name FROM group_members gm JOIN groups g ON g.id = gm.group_id
             JOIN students s ON s.id = gm.student_id JOIN users u ON u.id = s.user_id WHERE g.teacher_id = ? ORDER BY u.full_name LIMIT 40`,
            t.id,
          )
        : [];
      fail(`Не указан studentId. Доступные ученики: ${list.map((s) => `${s.full_name} (${s.id})`).join(", ") || "нет"}`);
    }
    const list = all<{ id: number; full_name: string }>(
      `SELECT s.id, u.full_name FROM students s JOIN users u ON u.id = s.user_id WHERE s.org_id = ? ORDER BY u.full_name LIMIT 40`,
      user.orgId ?? 0,
    );
    fail(`Не указан studentId. Ученики центра: ${list.map((s) => `${s.full_name} (${s.id})`).join(", ") || "нет"}`);
  }
  // Staff / teacher: assertStudentAccess enforces org + teacher-group scope.
  assertStudentAccess(user, requested!);
  return requested!;
}

/** Resolves the set of students a schedule/assignment query should cover. */
function resolveTargetStudents(user: SessionUser, args: Record<string, unknown>): number[] {
  const requested = num(args.studentId);
  if (requested) {
    if (user.role === "STUDENT" && studentOf(user.id)?.id !== requested) fail("Нет доступа к данным другого ученика");
    if (user.role !== "STUDENT") assertStudentAccess(user, requested);
    return [requested];
  }
  if (user.role === "PARENT") {
    const kids = childrenOfParent(user.id);
    if (kids.length === 0) fail("К вам не привязан ни один ученик");
    return kids.map((k) => k.id);
  }
  if (user.role === "STUDENT") {
    const own = studentOf(user.id);
    if (!own) fail("Профиль ученика не найден");
    return [own.id];
  }
  return accessibleStudentIds(user);
}

function groupIdsForStudents(studentIds: number[]): number[] {
  if (studentIds.length === 0) return [];
  const ph = studentIds.map(() => "?").join(",");
  return all<{ group_id: number }>(`SELECT DISTINCT group_id FROM group_members WHERE student_id IN (${ph})`, ...studentIds).map(
    (r) => r.group_id,
  );
}

function visibleGroupIds(user: SessionUser, args: Record<string, unknown>): number[] {
  if (isAdmin(user)) {
    return all<{ id: number }>("SELECT id FROM groups WHERE org_id = ?", user.orgId ?? 0).map((g) => g.id);
  }
  if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    return t ? teacherGroupIds(t.id) : [];
  }
  // STUDENT / PARENT: groups of themselves / their children.
  const kids = user.role === "PARENT" ? childrenOfParent(user.id).map((k) => k.id) : [];
  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    return s ? studentGroupIds(s.id) : [];
  }
  return groupIdsForStudents(kids);
}

function isoOr(v: unknown, fallback: Date): string {
  const s = str(v);
  if (!s) return fallback.toISOString();
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? fallback.toISOString() : d.toISOString();
}

export const AI_TOOLS: ToolDef[] = [
  {
    name: "get_student_profile",
    description:
      "Профиль ученика: имя, класс, центр, группы, курсы, уровень, XP, статус портфолио. Для ученика — только свой профиль, для родителя — только свои дети. studentId можно не указывать ученику/родителю с одним ребёнком.",
    parameters: {
      type: "object",
      properties: { studentId: { type: "integer", description: "ID ученика (необязательно)" } },
      additionalProperties: false,
    },
    execute(user, args) {
      const id = resolveStudentId(user, args);
      const row = get<{
        id: number;
        user_id: number;
        full_name: string;
        grade: string | null;
        birth_date: string | null;
        notes: string | null;
        portfolio_slug: string | null;
        is_public: number | null;
        org_name: string;
      }>(
        `SELECT s.id, s.user_id, u.full_name, s.grade, s.birth_date, s.notes, p.slug AS portfolio_slug, p.is_public, o.name AS org_name
         FROM students s JOIN users u ON u.id = s.user_id JOIN organizations o ON o.id = s.org_id
         LEFT JOIN portfolios p ON p.student_id = s.id WHERE s.id = ?`,
        id,
      );
      if (!row) fail("Ученик не найден");
      const groups = all<{ id: number; name: string; course: string | null; teacher: string | null }>(
        `SELECT g.id, g.name, c.title AS course, tu.full_name AS teacher FROM group_members gm
         JOIN groups g ON g.id = gm.group_id LEFT JOIN courses c ON c.id = g.course_id
         LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
         WHERE gm.student_id = ? ORDER BY g.name`,
        id,
      );
      const lvl = computeLevelState(row.user_id, user.orgId ?? 0);
      return {
        studentId: row.id,
        fullName: row.full_name,
        grade: row.grade,
        center: row.org_name,
        level: lvl.level.level,
        levelName: lvl.level.name,
        xp: lvl.xp,
        xpToNextLevel: lvl.xpToNext,
        groups: groups.map((g) => ({ id: g.id, name: g.name, course: g.course, teacher: g.teacher })),
        portfolio: { slug: row.portfolio_slug, isPublic: Boolean(row.is_public) },
      };
    },
  },
  {
    name: "get_student_progress",
    description:
      "Прогресс ученика: уровень и XP, прогресс до следующего уровня, посещаемость (процент, серия, пропуски), завершённые модули, сданные и проверенные задания, достижения, последние начисления XP.",
    parameters: {
      type: "object",
      properties: { studentId: { type: "integer", description: "ID ученика (необязательно)" } },
      additionalProperties: false,
    },
    execute(user, args) {
      const id = resolveStudentId(user, args);
      const s = assertStudentAccess(user, id);
      const orgId = user.orgId ?? s.org_id;
      const stats = getStudentStats(id, orgId);
      const lvl = computeLevelState(s.user_id, orgId);
      const recentXp = all<{ amount: number; reason: string; created_at: string }>(
        "SELECT amount, reason, created_at FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL ORDER BY id DESC LIMIT 8",
        s.user_id,
      ).map((t) => ({ amount: t.amount, reason: t.reason, at: fmtDate(t.created_at, orgId) }));
      const ach = studentAchievements(id).map((a) => ({ name: a.name, awardedAt: fmtDate(a.awarded_at, orgId) }));
      const subs = get<{ total: number; submitted: number; reviewed: number }>(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS submitted,
                COALESCE(SUM(CASE WHEN s.status = 'REVIEWED' THEN 1 ELSE 0 END), 0) AS reviewed
         FROM assignments a
         LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
         WHERE a.group_id IN (SELECT group_id FROM group_members WHERE student_id = ?) AND a.is_published = 1`,
        id,
        id,
      );
      return {
        studentId: id,
        studentName: s.full_name,
        level: lvl.level.level,
        levelName: lvl.level.name,
        xp: lvl.xp,
        xpIntoLevel: lvl.xpIntoLevel,
        xpToNextLevel: lvl.xpToNext,
        progressPercent: lvl.progress,
        nextLevel: lvl.next ? { level: lvl.next.level, name: lvl.next.name, xpRequired: lvl.next.xp_required } : null,
        attendance: {
          totalSessions: stats.attendanceTotal,
          attended: stats.attended,
          present: stats.present,
          late: stats.late,
          absent: stats.absent,
          excused: stats.excused,
          attendanceRatePercent: stats.attendanceRate,
          currentStreak: stats.currentStreak,
          bestStreak: stats.maxStreak,
        },
        modulesCompleted: stats.modulesCompleted,
        coursesCount: stats.courses,
        projectsCount: stats.projects,
        assignments: { total: subs?.total ?? 0, submitted: subs?.submitted ?? 0, reviewed: subs?.reviewed ?? 0 },
        achievements: ach,
        recentXp,
      };
    },
  },
  {
    name: "get_attendance",
    description: "История посещаемости ученика (или детей родителя): дата занятия, группа, статус (PRESENT/ABSENT/LATE/EXCUSED). Можно ограничить датами from/to (ISO).",
    parameters: {
      type: "object",
      properties: {
        studentId: { type: "integer", description: "ID ученика (необязательно)" },
        from: { type: "string", description: "Начало периода ISO (необязательно)" },
        to: { type: "string", description: "Конец периода ISO (необязательно)" },
        limit: { type: "integer", description: "Максимум записей (по умолчанию 20)" },
      },
      additionalProperties: false,
    },
    execute(user, args) {
      const ids = resolveTargetStudents(user, args);
      if (ids.length === 0) fail("Нет доступных учеников");
      const from = isoOr(args.from, new Date(Date.now() - 90 * 86400_000));
      const to = isoOr(args.to, new Date(Date.now() + 86400_000));
      const limit = Math.min(Math.max(num(args.limit) ?? 20, 1), 60);
      const ph = ids.map(() => "?").join(",");
      const orgId = user.orgId ?? 0;
      const rows = all<{ student_id: number; full_name: string; status: AttendanceStatus; starts_at: string; group_name: string; note: string | null }>(
        `SELECT a.student_id, u.full_name, a.status, s.starts_at, g.name AS group_name, a.note
         FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN students st ON st.id = a.student_id
         JOIN users u ON u.id = st.user_id JOIN groups g ON g.id = s.group_id
         WHERE a.student_id IN (${ph}) AND s.starts_at >= ? AND s.starts_at <= ? AND s.status != 'CANCELLED'
         ORDER BY s.starts_at DESC LIMIT ?`,
        ...ids,
        from,
        to,
        limit,
      );
      // Aggregate per student (never expose other students in parent views).
      return rows.map((r) => ({
        studentId: r.student_id,
        studentName: r.full_name,
        date: fmtDate(r.starts_at, orgId),
        group: r.group_name,
        status: r.status,
        statusLabel: ATTENDANCE_LABELS[r.status],
        note: r.note,
      }));
    },
  },
  {
    name: "get_schedule",
    description: "Расписание занятий: для ученика/родителя — занятия его/детей, для преподавателя — его групп, для администратора — всего центра. Возвращает даты, группы, кабинеты, статус (PLANNED/CANCELLED).",
    parameters: {
      type: "object",
      properties: {
        from: { type: "string", description: "Начало периода ISO (необязательно), по умолчанию сейчас" },
        to: { type: "string", description: "Конец периода ISO (необязательно), по умолчанию +7 дней" },
        groupId: { type: "integer", description: "Фильтр по группе (необязательно)" },
        limit: { type: "integer", description: "Максимум занятий (по умолчанию 12)" },
      },
      additionalProperties: false,
    },
    execute(user, args) {
      const orgId = user.orgId ?? 0;
      let gids = visibleGroupIds(user, args);
      const gid = num(args.groupId);
      if (gid) {
        if (isAdmin(user)) assertGroupAccess(user, gid);
        else if (!gids.includes(gid)) fail("Нет доступа к расписанию этой группы");
        gids = [gid];
      }
      if (gids.length === 0) return { timezone: orgTz(orgId), classes: [] };
      const from = isoOr(args.from, new Date());
      const to = isoOr(args.to, new Date(Date.now() + 7 * 86400_000));
      const limit = Math.min(Math.max(num(args.limit) ?? 12, 1), 50);
      const ph = gids.map(() => "?").join(",");
      const rows = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; status: string; group_name: string; teacher: string | null; course: string | null }>(
        `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, sc.status, g.name AS group_name, tu.full_name AS teacher, c.title AS course
         FROM schedules sc JOIN groups g ON g.id = sc.group_id LEFT JOIN courses c ON c.id = g.course_id
         LEFT JOIN teachers t ON t.id = sc.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
         WHERE sc.group_id IN (${ph}) AND sc.starts_at >= ? AND sc.starts_at <= ?
         ORDER BY sc.starts_at ASC LIMIT ?`,
        ...gids,
        from,
        to,
        limit,
      );
      return {
        timezone: orgTz(orgId),
        period: { from: fmtDate(from, orgId), to: fmtDate(to, orgId) },
        classes: rows.map((r) => ({
          id: r.id,
          title: r.title,
          startsAt: fmtDate(r.starts_at, orgId),
          endsAt: fmtDate(r.ends_at, orgId),
          room: r.room,
          group: r.group_name,
          teacher: r.teacher,
          course: r.course,
          status: r.status === "CANCELLED" ? "ОТМЕНЕНО" : "ЗАПЛАНИРОВАНО",
        })),
      };
    },
  },
  {
    name: "get_group_information",
    description: "Информация о группе: название, курс, преподаватель, вместимость, число учеников, состав (имена). Без groupId возвращает список доступных групп.",
    parameters: {
      type: "object",
      properties: { groupId: { type: "integer", description: "ID группы (необязательно)" } },
      additionalProperties: false,
    },
    execute(user, args) {
      const gid = num(args.groupId);
      if (!gid) {
        const ids = visibleGroupIds(user, args);
        if (ids.length === 0) return { groups: [] };
        const ph = ids.map(() => "?").join(",");
        const rows = all<{ id: number; name: string; course: string | null; teacher: string | null; members: number }>(
          `SELECT g.id, g.name, c.title AS course, tu.full_name AS teacher,
                  (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS members
           FROM groups g LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
           LEFT JOIN users tu ON tu.id = t.user_id WHERE g.id IN (${ph}) ORDER BY g.name`,
          ...ids,
        );
        return { groups: rows };
      }
      const g = assertGroupAccess(user, gid);
      const info = get<{ course: string | null; teacher: string | null; branch: string | null }>(
        `SELECT c.title AS course, tu.full_name AS teacher, b.name AS branch FROM groups g
         LEFT JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
         LEFT JOIN users tu ON tu.id = t.user_id LEFT JOIN branches b ON b.id = g.branch_id WHERE g.id = ?`,
        gid,
      );
      const members = all<{ id: number; full_name: string }>(
        `SELECT s.id, u.full_name FROM group_members gm JOIN students s ON s.id = gm.student_id JOIN users u ON u.id = s.user_id
         WHERE gm.group_id = ? ORDER BY u.full_name`,
        gid,
      );
      return {
        groupId: g.id,
        name: g.name,
        course: info?.course,
        teacher: info?.teacher,
        branch: info?.branch,
        capacity: g.capacity,
        isActive: Boolean(g.is_active),
        membersCount: members.length,
        members: members.map((m) => ({ id: m.id, name: m.full_name })),
      };
    },
  },
  {
    name: "get_course_information",
    description: "Информация о курсе: описание, уровень, модули, темы уроков, XP за модули. Без courseId возвращает список опубликованных курсов центра.",
    parameters: {
      type: "object",
      properties: { courseId: { type: "integer", description: "ID курса (необязательно)" } },
      additionalProperties: false,
    },
    execute(user, args) {
      const cid = num(args.courseId);
      const orgId = user.orgId ?? 0;
      if (!cid) {
        return {
          courses: all<{ id: number; title: string; level: string; description: string | null; modules: number }>(
            `SELECT c.id, c.title, c.level, c.description, (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS modules
             FROM courses c WHERE c.org_id = ? AND c.is_published = 1 ORDER BY c.title`,
            orgId,
          ),
        };
      }
      const c = get<{ id: number; org_id: number; title: string; description: string | null; level: string; is_published: number }>(
        "SELECT id, org_id, title, description, level, is_published FROM courses WHERE id = ?",
        cid,
      );
      if (!c || c.org_id !== orgId) fail("Курс не найден");
      if (!c.is_published && !isAdmin(user)) fail("Курс не опубликован");
      const modules = all<{ id: number; title: string; description: string | null; xp_reward: number }>(
        "SELECT id, title, description, xp_reward FROM course_modules WHERE course_id = ? ORDER BY order_index, id",
        cid,
      );
      return {
        courseId: c.id,
        title: c.title,
        description: c.description,
        level: c.level,
        modules: modules.map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          xpReward: m.xp_reward,
          lessons: all<{ title: string; duration_min: number }>(
            "SELECT title, duration_min FROM lessons WHERE module_id = ? ORDER BY order_index, id",
            m.id,
          ).map((l) => ({ title: l.title, durationMin: l.duration_min })),
        })),
      };
    },
  },
  {
    name: "get_assignments",
    description: "Домашние задания: для ученика/родителя — задания групп ученика со статусом сдачи и дедлайном; для преподавателя — задания его групп; для администратора — задания центра.",
    parameters: {
      type: "object",
      properties: {
        studentId: { type: "integer", description: "ID ученика (необязательно)" },
        groupId: { type: "integer", description: "ID группы (необязательно)" },
        onlyOverdue: { type: "boolean", description: "Только просроченные несданные (необязательно)" },
      },
      additionalProperties: false,
    },
    execute(user, args) {
      const orgId = user.orgId ?? 0;
      const gid = num(args.groupId);
      if (gid) {
        const g = assertGroupAccess(user, gid);
        const rows = all<{ id: number; title: string; description: string | null; due_at: string | null; xp_reward: number; group_name: string; submissions: number }>(
          `SELECT a.id, a.title, a.description, a.due_at, a.xp_reward, g.name AS group_name,
                  (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submissions
           FROM assignments a JOIN groups g ON g.id = a.group_id WHERE a.group_id = ? AND a.is_published = 1 ORDER BY a.due_at DESC LIMIT 30`,
          g.id,
        );
        return rows.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          dueAt: r.due_at ? fmtDate(r.due_at, orgId) : null,
          xpReward: r.xp_reward,
          group: r.group_name,
          submissions: r.submissions,
        }));
      }
      if (user.role === "STUDENT" || user.role === "PARENT") {
        const ids = resolveTargetStudents(user, args);
        const ph = ids.map(() => "?").join(",");
        const rows = all<{
          id: number;
          title: string;
          description: string | null;
          due_at: string | null;
          xp_reward: number;
          group_name: string;
          student_id: number;
          student_name: string;
          submission_status: string | null;
          score: number | null;
        }>(
          `SELECT a.id, a.title, a.description, a.due_at, a.xp_reward, g.name AS group_name,
                  st.id AS student_id, su.full_name AS student_name, sub.status AS submission_status, sub.score
           FROM assignments a JOIN groups g ON g.id = a.group_id
           JOIN group_members gm ON gm.group_id = a.group_id AND gm.student_id IN (${ph})
           JOIN students st ON st.id = gm.student_id JOIN users su ON su.id = st.user_id
           LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = st.id
           WHERE a.is_published = 1 ORDER BY a.due_at ASC LIMIT 40`,
          ...ids,
        );
        const now = Date.now();
        const mapped = rows.map((r) => ({
          id: r.id,
          studentName: r.student_name,
          title: r.title,
          description: r.description,
          group: r.group_name,
          dueAt: r.due_at ? fmtDate(r.due_at, orgId) : null,
          xpReward: r.xp_reward,
          submitted: Boolean(r.submission_status),
          submissionStatus: r.submission_status,
          score: r.score,
          overdue: !r.submission_status && r.due_at != null && new Date(r.due_at).getTime() < now,
        }));
        return args.onlyOverdue ? mapped.filter((m) => m.overdue) : mapped;
      }
      // Teacher / admin without groupId: list own groups' assignments.
      const gids = visibleGroupIds(user, {});
      if (gids.length === 0) return [];
      const ph = gids.map(() => "?").join(",");
      return all<{ id: number; title: string; due_at: string | null; xp_reward: number; group_name: string; submissions: number }>(
        `SELECT a.id, a.title, a.due_at, a.xp_reward, g.name AS group_name,
                (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submissions
         FROM assignments a JOIN groups g ON g.id = a.group_id WHERE a.group_id IN (${ph}) ORDER BY a.due_at DESC LIMIT 30`,
        ...gids,
      ).map((r) => ({
        id: r.id,
        title: r.title,
        dueAt: r.due_at ? fmtDate(r.due_at, orgId) : null,
        xpReward: r.xp_reward,
        group: r.group_name,
        submissions: r.submissions,
      }));
    },
  },
  {
    name: "get_achievements",
    description: "Достижения ученика (полученные) и каталог доступных достижений центра с условиями и XP-наградой.",
    parameters: {
      type: "object",
      properties: { studentId: { type: "integer", description: "ID ученика (необязательно)" } },
      additionalProperties: false,
    },
    execute(user, args) {
      const orgId = user.orgId ?? 0;
      const catalog = all<{ id: number; name: string; description: string; rarity: string; condition_type: string; condition_value: number; xp_reward: number }>(
        "SELECT id, name, description, rarity, condition_type, condition_value, xp_reward FROM achievements WHERE org_id = ? AND is_active = 1 ORDER BY id",
        orgId,
      );
      let earned: { name: string; awardedAt: string }[] | null = null;
      if (user.role === "STUDENT" || user.role === "PARENT" || num(args.studentId) || user.role === "TEACHER") {
        try {
          const id = resolveStudentId(user, args);
          earned = studentAchievements(id).map((a) => ({ name: a.name, awardedAt: fmtDate(a.awarded_at, orgId) }));
        } catch (e) {
          if (!(e instanceof ToolError)) throw e;
          if (user.role === "STUDENT" || user.role === "PARENT") throw e;
          return { catalog: catalog.map((c) => ({ name: c.name, description: c.description, rarity: c.rarity, xpReward: c.xp_reward })) };
        }
      }
      return {
        earned,
        catalog: catalog.map((c) => ({ name: c.name, description: c.description, rarity: c.rarity, xpReward: c.xp_reward })),
      };
    },
  },
  {
    name: "get_center_rules",
    description: "Правила образовательного центра, описание центра, правила начисления XP и уровней. Используй для любых вопросов о правилах, оплате, поведении, XP.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    execute(user) {
      const orgId = user.orgId ?? 0;
      const org = get<{ name: string; settings: string }>("SELECT name, settings FROM organizations WHERE id = ?", orgId);
      if (!org) fail("Центр не найден");
      const s = getOrgSettings(orgId);
      const merged = { ...DEFAULT_SETTINGS, ...s };
      return {
        centerName: org.name,
        rules: merged.center.rules,
        about: merged.center.about,
        xpRules: {
          attendancePresent: merged.gamification.attendanceXp.PRESENT,
          attendanceLate: merged.gamification.attendanceXp.LATE,
          assignmentReviewed: merged.gamification.assignmentXp,
          moduleCompleted: merged.gamification.moduleXp,
          projectPublished: merged.gamification.projectXp,
          note: "XP начисляется автоматически за посещение занятий (через журнал), проверенные задания, завершённые модули и достижения. Повторное начисление за одно событие исключено.",
        },
        levelThresholds: all<{ level: number; name: string; xp_required: number }>(
          "SELECT level, name, xp_required FROM levels WHERE org_id = ? ORDER BY level",
          orgId,
        ),
        timezone: orgTz(orgId),
      };
    },
  },
];

export function toolByName(name: string): ToolDef | undefined {
  return AI_TOOLS.find((t) => t.name === name);
}

/** Executes a tool by name with full error isolation. Returns JSON-serialisable data. */
export async function executeTool(user: SessionUser, name: string, args: Record<string, unknown>): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  const tool = toolByName(name);
  if (!tool) return { ok: false, error: `Инструмент ${name} не существует` };
  try {
    const data = await tool.execute(user, args ?? {});
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ToolError) return { ok: false, error: e.message };
    const msg = e instanceof Error ? e.message : "Ошибка инструмента";
    console.error("[ai:tool]", name, e);
    return { ok: false, error: msg };
  }
}

/** OpenAI-style tool schemas for the LLM. */
export function openAiToolSchemas() {
  return AI_TOOLS.map((t) => ({
    type: "function" as const,
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
}

export { getRow };
