import { all, get, run, insert, tx } from "./db";
import { assertSessionAccess } from "./access";
import { badRequest, forbidden, notFound } from "./api";
import { getOrgSettings } from "./settings";
import { awardXp, evaluateAchievements, revokeXp } from "./gamification";
import { notifyUser } from "./notifications";
import { audit } from "./audit";
import type { SessionUser } from "./auth";
import { roleHasPermission } from "./rbac";

export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Присутствует",
  ABSENT: "Отсутствует",
  LATE: "Опоздал",
  EXCUSED: "Уважительная причина",
};

/** Returns the session for a schedule occurrence, creating it on first access. */
export function ensureSession(scheduleId: number, orgId: number, actorId: number | null) {
  return tx(() => {
    const existing = get<{ id: number }>("SELECT id FROM sessions WHERE schedule_id = ?", scheduleId);
    if (existing) return existing.id;
    const sch = get<{
      id: number;
      org_id: number;
      group_id: number;
      teacher_id: number | null;
      starts_at: string;
      ends_at: string;
      status: string;
    }>("SELECT * FROM schedules WHERE id = ?", scheduleId);
    if (!sch) throw notFound("Занятие расписания не найдено");
    if (sch.org_id !== orgId) throw forbidden();
    if (sch.status === "CANCELLED") throw badRequest("Нельзя открыть отменённое занятие");
    return insert(
      `INSERT INTO sessions (org_id, schedule_id, group_id, teacher_id, starts_at, ends_at, status)
       VALUES (?, ?, ?, ?, ?, ?, 'ONGOING')`,
      sch.org_id,
      sch.id,
      sch.group_id,
      sch.teacher_id,
      sch.starts_at,
      sch.ends_at,
    );
  });
}

function activeAttendanceXp(userId: number, attendanceId: number) {
  return get<{ id: number; amount: number }>(
    `SELECT id, amount FROM xp_transactions
     WHERE user_id = ? AND source_type = 'attendance' AND (source_id = ? OR source_id LIKE ?)
       AND revoked_at IS NULL AND compensates_id IS NULL
     ORDER BY id DESC LIMIT 1`,
    userId,
    String(attendanceId),
    `${attendanceId}#%`,
  );
}

/**
 * Keeps the XP ledger in sync with an attendance status.
 * - PRESENT/LATE earn configured XP (once per attendance record).
 * - Changing a rewarding status to another one revokes the previous entry first.
 * - ABSENT/EXCUSED earns nothing and revokes an existing award.
 */
export function syncAttendanceXp(params: {
  orgId: number;
  studentUserId: number;
  attendanceId: number;
  status: AttendanceStatus;
  actorId: number | null;
  actorName: string | null;
}) {
  const rules = getOrgSettings(params.orgId).gamification.attendanceXp;
  const desired = Math.max(0, Math.trunc(rules[params.status] ?? 0));
  const active = activeAttendanceXp(params.studentUserId, params.attendanceId);
  if (active && active.amount === desired) return { changed: false, awarded: 0 };
  if (active) revokeXp(active.id, params.actorId, params.actorName);
  if (desired > 0) {
    const res = awardXp({
      orgId: params.orgId,
      userId: params.studentUserId,
      amount: desired,
      reason: `Посещение занятия: ${ATTENDANCE_LABELS[params.status]}`,
      sourceType: "attendance",
      sourceId: String(params.attendanceId),
      createdBy: params.actorId,
    });
    return { changed: true, awarded: res.awarded ? desired : 0 };
  }
  return { changed: true, awarded: 0 };
}

export interface AttendanceMark {
  studentId: number;
  status: AttendanceStatus;
  note?: string | null;
}

/**
 * Saves attendance marks for a session.
 * - Marks can be changed while the session is ONGOING by its teacher or an admin.
 * - After the session is COMPLETED only users with `attendance.correct` may edit; every edit is audited.
 * - XP is awarded/revoked through the ledger (idempotent), and parents are notified about absences.
 */
export function saveAttendance(params: {
  user: SessionUser;
  sessionId: number;
  marks: AttendanceMark[];
  ip?: string;
}) {
  const { user, sessionId, marks } = params;
  const session = assertSessionAccess(user, sessionId);
  if (session.status === "CANCELLED") throw badRequest("Занятие отменено");
  const completed = session.status === "COMPLETED";
  const canCorrect = roleHasPermission(user.role, "attendance.correct");
  if (completed && !canCorrect) {
    throw forbidden("Занятие завершено. Исправлять отметки может только уполномоченный сотрудник");
  }
  if (marks.length === 0) throw badRequest("Нет отметок для сохранения");
  if (marks.length > 200) throw badRequest("Слишком много отметок за один раз");

  const members = all<{ student_id: number; user_id: number; full_name: string }>(
    `SELECT gm.student_id, u.id AS user_id, u.full_name FROM group_members gm
     JOIN students s ON s.id = gm.student_id JOIN users u ON u.id = s.user_id
     WHERE gm.group_id = ?`,
    session.group_id,
  );
  const memberMap = new Map(members.map((m) => [m.student_id, m]));
  const orgId = session.org_id;
  const settings = getOrgSettings(orgId);

  const summary = tx(() => {
    const results: { studentId: number; status: AttendanceStatus; previous: string | null; xpAwarded: number; xpRevoked: boolean }[] = [];
    const affectedStudents = new Set<number>();
    for (const mark of marks) {
      const member = memberMap.get(mark.studentId);
      if (!member) throw badRequest("Ученик не состоит в группе этого занятия");
      if (!ATTENDANCE_STATUSES.includes(mark.status)) throw badRequest("Некорректный статус посещаемости");
      const existing = get<{ id: number; status: AttendanceStatus; note: string | null }>(
        "SELECT id, status, note FROM attendance WHERE session_id = ? AND student_id = ?",
        sessionId,
        mark.studentId,
      );
      const now = new Date().toISOString();
      let attendanceId: number;
      if (!existing) {
        attendanceId = insert(
          `INSERT INTO attendance (session_id, student_id, status, note, marked_by, marked_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          sessionId,
          mark.studentId,
          mark.status,
          mark.note ?? null,
          user.id,
          now,
          now,
        );
      } else {
        attendanceId = existing.id;
        const statusChanged = existing.status !== mark.status;
        const noteChanged = (existing.note ?? null) !== (mark.note ?? null) && mark.note !== undefined;
        if (!statusChanged && !noteChanged) {
          // Nothing changed: make sure XP is consistent, but don't touch audit.
          const active = activeAttendanceXp(member.user_id, attendanceId);
          summaryNoop: {
            if (active && active.amount === (settings.gamification.attendanceXp[mark.status] ?? 0)) {
              results.push({ studentId: mark.studentId, status: mark.status, previous: existing.status, xpAwarded: 0, xpRevoked: false });
              break summaryNoop;
            }
          }
          const sync = syncAttendanceXp({
            orgId,
            studentUserId: member.user_id,
            attendanceId,
            status: mark.status,
            actorId: user.id,
            actorName: user.name,
          });
          results.push({ studentId: mark.studentId, status: mark.status, previous: existing.status, xpAwarded: sync.awarded, xpRevoked: false });
          affectedStudents.add(mark.studentId);
          continue;
        }
        run(
          "UPDATE attendance SET status = ?, note = ?, marked_by = ?, updated_at = ? WHERE id = ?",
          mark.status,
          mark.note !== undefined ? (mark.note ?? null) : existing.note,
          user.id,
          now,
          attendanceId,
        );
        if (statusChanged) {
          audit({
            orgId,
            actorId: user.id,
            actorName: user.name,
            action: completed ? "attendance.correct" : "attendance.update",
            entityType: "attendance",
            entityId: attendanceId,
            meta: { sessionId, studentId: mark.studentId, from: existing.status, to: mark.status },
            ip: params.ip,
          });
        }
      }

      const sync = syncAttendanceXp({
        orgId,
        studentUserId: member.user_id,
        attendanceId,
        status: mark.status,
        actorId: user.id,
        actorName: user.name,
      });
      results.push({
        studentId: mark.studentId,
        status: mark.status,
        previous: existing?.status ?? null,
        xpAwarded: sync.awarded,
        xpRevoked: existing != null && existing.status !== "ABSENT" && existing.status !== "EXCUSED" && sync.awarded === 0 && mark.status !== existing.status,
      });
      affectedStudents.add(mark.studentId);

      // Parent alerts for unexcused absences (only when the status actually becomes ABSENT).
      if (mark.status === "ABSENT" && existing?.status !== "ABSENT" && settings.notifications.absenceAlerts) {
        const parents = all<{ user_id: number }>(
          `SELECT p.user_id FROM parent_student_relations r JOIN parents p ON p.id = r.parent_id WHERE r.student_id = ?`,
          mark.studentId,
        );
        const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
        const when = new Date(session.starts_at);
        const whenStr = when.toLocaleString("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        for (const p of parents) {
          notifyUser({
            orgId,
            userId: p.user_id,
            type: "ABSENT",
            title: `Пропуск занятия: ${member.full_name}`,
            body: `${member.full_name} отсутствовал(а) на занятии ${whenStr} (${tz}). Свяжитесь с преподавателем, если причина уважительная.`,
            dedupeKey: `absent:${attendanceId}:${p.user_id}`,
          });
        }
      }
    }
    return results;
  });

  for (const sid of new Set(summary.map((r) => r.studentId))) {
    try {
      evaluateAchievements(sid, orgId);
    } catch (e) {
      console.error("[attendance] achievements", e);
    }
  }
  return summary;
}

/** Marks the session as completed (closes the journal for teachers). */
export function completeSession(user: SessionUser, sessionId: number, ip?: string) {
  const session = assertSessionAccess(user, sessionId);
  if (session.status === "COMPLETED") return { already: true };
  const unmarked = get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM group_members gm
     WHERE gm.group_id = ? AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.session_id = ? AND a.student_id = gm.student_id)`,
    session.group_id,
    sessionId,
  );
  if ((unmarked?.c ?? 0) > 0) {
    throw badRequest(`Отметьте посещаемость всех учеников: осталось ${unmarked?.c} без отметки`);
  }
  run("UPDATE sessions SET status = 'COMPLETED', completed_at = ? WHERE id = ?", new Date().toISOString(), sessionId);
  audit({
    orgId: session.org_id,
    actorId: user.id,
    actorName: user.name,
    action: "attendance.complete",
    entityType: "session",
    entityId: sessionId,
    ip,
  });
  return { already: false };
}
