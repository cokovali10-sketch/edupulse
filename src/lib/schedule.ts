import { all, get } from "./db";
import { conflict } from "./api";
import { notifyUser } from "./notifications";
import { getOrgSettings } from "./settings";

export interface ConflictInput {
  orgId: number;
  groupId: number;
  teacherId: number | null;
  branchId: number | null;
  room: string | null;
  startsAt: string;
  endsAt: string;
  excludeId?: number | null;
}

export interface Conflict {
  type: "group" | "teacher" | "room";
  scheduleId: number;
  title: string;
  startsAt: string;
  endsAt: string;
  message: string;
}

/** Finds overlapping non-cancelled classes for the group, teacher and room. */
export function findConflicts(input: ConflictInput): Conflict[] {
  const out: Conflict[] = [];
  const ex = input.excludeId ?? 0;
  const base = `SELECT sc.id, sc.title, sc.starts_at, sc.ends_at, sc.room, g.name AS group_name, tu.full_name AS teacher
                FROM schedules sc JOIN groups g ON g.id = sc.group_id
                LEFT JOIN teachers t ON t.id = sc.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
                WHERE sc.org_id = ? AND sc.status != 'CANCELLED' AND sc.id != ? AND sc.starts_at < ? AND sc.ends_at > ?`;
  const overlap = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; group_name: string; teacher: string | null }>(
    base + " AND sc.group_id = ?",
    input.orgId,
    ex,
    input.endsAt,
    input.startsAt,
    input.groupId,
  );
  for (const r of overlap) {
    out.push({ type: "group", scheduleId: r.id, title: r.title, startsAt: r.starts_at, endsAt: r.ends_at, message: `Группа «${r.group_name}» уже занимается в это время (${r.title})` });
  }
  if (input.teacherId) {
    const teacherRows = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; group_name: string; teacher: string | null }>(
      base + " AND sc.teacher_id = ?",
      input.orgId,
      ex,
      input.endsAt,
      input.startsAt,
      input.teacherId,
    );
    for (const r of teacherRows) {
      if (overlap.some((o) => o.id === r.id)) continue;
      out.push({ type: "teacher", scheduleId: r.id, title: r.title, startsAt: r.starts_at, endsAt: r.ends_at, message: `Преподаватель ${r.teacher ?? ""} уже ведёт группу «${r.group_name}» в это время` });
    }
  }
  if (input.room && input.room.trim()) {
    const roomRows = all<{ id: number; title: string; starts_at: string; ends_at: string; room: string | null; group_name: string; teacher: string | null }>(
      base + " AND lower(trim(sc.room)) = lower(trim(?)) AND IFNULL(sc.branch_id, -1) = IFNULL(?, -1)",
      input.orgId,
      ex,
      input.endsAt,
      input.startsAt,
      input.room.trim(),
      input.branchId,
    );
    for (const r of roomRows) {
      if (overlap.some((o) => o.id === r.id)) continue;
      out.push({ type: "room", scheduleId: r.id, title: r.title, startsAt: r.starts_at, endsAt: r.ends_at, message: `Кабинет «${r.room}» занят группой «${r.group_name}» в это время` });
    }
  }
  // De-duplicate (same conflicting schedule reported twice for group+teacher is fine, but keep messages meaningful).
  return out;
}

export function assertNoConflicts(input: ConflictInput) {
  const conflicts = findConflicts(input);
  if (conflicts.length > 0) {
    throw conflict(`Конфликт расписания: ${conflicts[0].message}`, conflicts);
  }
}

export function scheduleRecipients(groupId: number): number[] {
  const students = all<{ user_id: number }>(
    `SELECT s.user_id FROM group_members gm JOIN students s ON s.id = gm.student_id WHERE gm.group_id = ?`,
    groupId,
  ).map((r) => r.user_id);
  const parents = all<{ user_id: number }>(
    `SELECT DISTINCT p.user_id FROM group_members gm JOIN parent_student_relations r ON r.student_id = gm.student_id
     JOIN parents p ON p.id = r.parent_id WHERE gm.group_id = ?`,
    groupId,
  ).map((r) => r.user_id);
  const teacher = all<{ user_id: number }>(
    "SELECT t.user_id FROM groups g JOIN teachers t ON t.id = g.teacher_id WHERE g.id = ?",
    groupId,
  ).map((r) => r.user_id);
  return [...new Set([...students, ...parents, ...teacher])];
}

export function formatScheduleWhen(iso: string, orgId: number): string {
  const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
  try {
    return new Intl.DateTimeFormat("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function notifyScheduleChange(schedule: { id: number; groupId: number; groupName: string; startsAt: string }, orgId: number, kind: "created" | "cancelled" | "rescheduled") {
  if (!getOrgSettings(orgId).notifications.scheduleChanges) return;
  const when = formatScheduleWhen(schedule.startsAt, orgId);
  const title = kind === "created" ? "Новое занятие в расписании" : kind === "cancelled" ? "Занятие отменено" : "Занятие перенесено";
  const body =
    kind === "created"
      ? `Группа «${schedule.groupName}»: занятие ${when}.`
      : kind === "cancelled"
        ? `Группа «${schedule.groupName}»: занятие ${when} отменено.`
        : `Группа «${schedule.groupName}»: занятие перенесено на ${when}.`;
  for (const userId of scheduleRecipients(schedule.groupId)) {
    notifyUser({ orgId, userId, type: "SCHEDULE_CHANGE", title, body, dedupeKey: `schedule:${schedule.id}:${kind}:${schedule.startsAt}:${userId}` });
  }
}
