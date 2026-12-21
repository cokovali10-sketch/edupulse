import { z } from "zod";
import { route, readJson, validate, notFound, badRequest, conflict } from "@/lib/api";
import { get, run } from "@/lib/db";
import { findConflicts, notifyScheduleChange } from "@/lib/schedule";
import { audit } from "@/lib/audit";

interface SchRow {
  id: number;
  org_id: number;
  group_id: number;
  teacher_id: number | null;
  branch_id: number | null;
  room: string | null;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  group_name: string;
}

function load(id: number, orgId: number): SchRow | undefined {
  return get<SchRow>(
    `SELECT sc.id, sc.org_id, sc.group_id, sc.teacher_id, sc.branch_id, sc.room, sc.title, sc.starts_at, sc.ends_at, sc.status, g.name AS group_name
     FROM schedules sc JOIN groups g ON g.id = sc.group_id WHERE sc.id = ? AND sc.org_id = ?`,
    id,
    orgId,
  );
}

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Некорректная дата");
const patchSchema = z.object({
  action: z.enum(["cancel", "restore", "reschedule"]),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
  room: z.string().trim().max(60).nullable().optional(),
  title: z.string().trim().min(2).max(160).optional(),
});

export const PATCH = route<{ id: string }>({ permission: "schedule.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const sc = load(id, orgId);
  if (!sc) throw notFound("Занятие не найдено");
  const body = validate(patchSchema, await readJson(req));
  const now = new Date().toISOString();
  const session = get<{ id: number; status: string }>("SELECT id, status FROM sessions WHERE schedule_id = ?", id);

  if (body.action === "cancel") {
    if (sc.status === "CANCELLED") throw badRequest("Занятие уже отменено");
    run("UPDATE schedules SET status = 'CANCELLED', updated_at = ? WHERE id = ?", now, id);
    if (session && session.status !== "COMPLETED") run("UPDATE sessions SET status = 'CANCELLED' WHERE id = ?", session.id);
    notifyScheduleChange({ id, groupId: sc.group_id, groupName: sc.group_name, startsAt: sc.starts_at }, orgId, "cancelled");
    audit({ orgId, actorId: user.id, actorName: user.name, action: "schedule.cancel", entityType: "schedule", entityId: id, meta: { startsAt: sc.starts_at }, ip });
    return { status: "CANCELLED" };
  }

  if (body.action === "restore") {
    if (sc.status !== "CANCELLED") throw badRequest("Занятие не отменено");
    const conflicts = findConflicts({ orgId, groupId: sc.group_id, teacherId: sc.teacher_id, branchId: sc.branch_id, room: sc.room, startsAt: sc.starts_at, endsAt: sc.ends_at, excludeId: id });
    if (conflicts.length) throw conflict(`Нельзя восстановить: ${conflicts[0].message}`, conflicts);
    run("UPDATE schedules SET status = 'PLANNED', updated_at = ? WHERE id = ?", now, id);
    if (session && session.status === "CANCELLED") run("UPDATE sessions SET status = 'ONGOING' WHERE id = ?", session.id);
    notifyScheduleChange({ id, groupId: sc.group_id, groupName: sc.group_name, startsAt: sc.starts_at }, orgId, "created");
    audit({ orgId, actorId: user.id, actorName: user.name, action: "schedule.restore", entityType: "schedule", entityId: id, ip });
    return { status: "PLANNED" };
  }

  // reschedule
  if (sc.status === "CANCELLED") throw badRequest("Сначала восстановите отменённое занятие");
  if (!body.startsAt || !body.endsAt) throw badRequest("Укажите новое время начала и окончания");
  const start = new Date(body.startsAt);
  const end = new Date(body.endsAt);
  if (end.getTime() <= start.getTime()) throw badRequest("Время окончания должно быть позже начала");
  if (end.getTime() - start.getTime() > 8 * 3600_000) throw badRequest("Занятие не может длиться дольше 8 часов");
  if (session?.status === "COMPLETED") throw badRequest("Нельзя перенести уже проведённое занятие");
  const room = body.room !== undefined ? body.room?.trim() || null : sc.room;
  const title = body.title?.trim() || sc.title;
  const conflicts = findConflicts({ orgId, groupId: sc.group_id, teacherId: sc.teacher_id, branchId: sc.branch_id, room, startsAt: start.toISOString(), endsAt: end.toISOString(), excludeId: id });
  if (conflicts.length) throw conflict(`Конфликт расписания: ${conflicts[0].message}`, conflicts);
  run("UPDATE schedules SET starts_at = ?, ends_at = ?, room = ?, title = ?, updated_at = ? WHERE id = ?", start.toISOString(), end.toISOString(), room, title, now, id);
  if (session) run("UPDATE sessions SET starts_at = ?, ends_at = ? WHERE id = ?", start.toISOString(), end.toISOString(), session.id);
  notifyScheduleChange({ id, groupId: sc.group_id, groupName: sc.group_name, startsAt: start.toISOString() }, orgId, "rescheduled");
  audit({ orgId, actorId: user.id, actorName: user.name, action: "schedule.reschedule", entityType: "schedule", entityId: id, meta: { from: sc.starts_at, to: start.toISOString(), room, title }, ip });
  return { status: "PLANNED", startsAt: start.toISOString(), endsAt: end.toISOString(), title };
});

export const DELETE = route<{ id: string }>({ permission: "schedule.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const sc = load(id, orgId);
  if (!sc) throw notFound("Занятие не найдено");
  const attendance = get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.schedule_id = ?",
    id,
  )?.c ?? 0;
  if (attendance > 0) throw badRequest("По занятию уже есть журнал посещаемости — используйте отмену вместо удаления");
  run("DELETE FROM schedules WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "schedule.delete", entityType: "schedule", entityId: id, meta: { startsAt: sc.starts_at }, ip });
  return { deleted: true };
});
