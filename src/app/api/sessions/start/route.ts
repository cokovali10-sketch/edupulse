import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { get } from "@/lib/db";
import { assertGroupAccess, assertSessionAccess } from "@/lib/access";
import { ensureSession, sessionDetail } from "@/lib/session";

const schema = z.object({ scheduleId: z.coerce.number().int().positive() });

/** Opens (or creates) the journal session for a schedule occurrence. Teacher must own the group; admins can open any. */
export const POST = route({ permission: "attendance.mark" }, async (req, { user, orgId }) => {
  const { scheduleId } = validate(schema, await readJson(req));
  const sc = get<{ id: number; org_id: number; group_id: number }>("SELECT id, org_id, group_id FROM schedules WHERE id = ?", scheduleId);
  if (!sc || sc.org_id !== orgId) throw badRequest("Занятие расписания не найдено");
  assertGroupAccess(user, sc.group_id);
  const sessionId = ensureSession(scheduleId, orgId, user.id);
  assertSessionAccess(user, sessionId);
  return sessionDetail(sessionId);
});
