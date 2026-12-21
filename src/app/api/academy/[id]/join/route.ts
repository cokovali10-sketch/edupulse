import { z } from "zod";
import { badRequest, forbidden, notFound, readJson, route, validate } from "@/lib/api";
import { get, run, tx } from "@/lib/db";
import { studentOf } from "@/lib/access";
import { awardXp } from "@/lib/gamification";

const bodySchema = z.object({
  action: z.enum(["join", "complete"]).default("join"),
});

export const POST = route<{ id: string }>({ permission: "achievements.view" }, async (req, { user, orgId, params }) => {
  const eventId = Number(params.id);
  if (!Number.isInteger(eventId) || eventId <= 0) throw badRequest("Некорректный ID события");

  const sRow = studentOf(user.id);
  if (!sRow) throw forbidden("Участвовать в событиях Live Academy могут только ученики");

  const event = get<{ id: number; org_id: number; title: string; xp_reward: number; ends_at: string }>(
    "SELECT id, org_id, title, xp_reward, ends_at FROM academy_events WHERE id = ?",
    eventId,
  );
  if (!event || (orgId && event.org_id !== orgId)) throw notFound("Событие не найдено");
  if (new Date(event.ends_at).getTime() < Date.now()) {
    throw badRequest("Срок участия в этом событии уже завершён");
  }

  const { action } = validate(bodySchema, await readJson(req).catch(() => ({})));
  const now = new Date().toISOString();

  const out = tx(() => {
    const existing = get<{ id: number; status: string; xp_awarded: number }>(
      "SELECT id, status, xp_awarded FROM academy_participations WHERE event_id = ? AND student_id = ?",
      event.id,
      sRow.id,
    );

    if (action === "join") {
      if (!existing) {
        run(
          "INSERT INTO academy_participations (event_id, student_id, status, progress, joined_at) VALUES (?, ?, 'joined', 0, ?)",
          event.id,
          sRow.id,
          now,
        );
      }
      return { status: existing?.status ?? "joined", xpAwarded: existing?.xp_awarded ?? 0 };
    }

    // Complete action (anti-abuse: only award XP once per event_id + student_id)
    if (existing?.status === "completed") {
      return { status: "completed", xpAwarded: existing.xp_awarded, duplicate: true };
    }

    if (!existing) {
      run(
        "INSERT INTO academy_participations (event_id, student_id, status, progress, xp_awarded, joined_at, completed_at) VALUES (?, ?, 'completed', 100, ?, ?, ?)",
        event.id,
        sRow.id,
        event.xp_reward,
        now,
        now,
      );
    } else {
      run(
        "UPDATE academy_participations SET status = 'completed', progress = 100, xp_awarded = ?, completed_at = ? WHERE id = ?",
        event.xp_reward,
        now,
        existing.id,
      );
    }

    const xpRes = awardXp({
      orgId: event.org_id,
      userId: user.id,
      amount: event.xp_reward,
      reason: `Live Academy: ${event.title}`,
      sourceType: "academy_event",
      sourceId: String(event.id),
      createdBy: user.id,
    });

    return {
      status: "completed",
      xpAwarded: xpRes.awarded ? event.xp_reward : 0,
      duplicate: xpRes.duplicate,
      levelUp: xpRes.levelUp ?? null,
    };
  });

  return out;
});
