import { z } from "zod";
import { badRequest, readJson, route, validate } from "@/lib/api";
import { all, get, insert } from "@/lib/db";
import { isAdmin, studentOf } from "@/lib/access";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(2000),
  eventType: z.enum(["challenge", "tournament", "season", "team_goal"]).default("challenge"),
  xpReward: z.coerce.number().int().min(10).max(500).default(50),
  daysDuration: z.coerce.number().int().min(1).max(90).default(14),
  groupId: z.coerce.number().int().positive().optional().nullable(),
});

function ensureStarterEvents(orgId: number) {
  const count = get<{ c: number }>("SELECT COUNT(*) AS c FROM academy_events WHERE org_id = ?", orgId)?.c ?? 0;
  if (count > 0) return;
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 86400_000).toISOString();
  const in14 = new Date(now.getTime() + 14 * 86400_000).toISOString();
  const in30 = new Date(now.getTime() + 30 * 86400_000).toISOString();
  const nowIso = now.toISOString();
  insert(
    `INSERT INTO academy_events (org_id, title, description, event_type, xp_reward, starts_at, ends_at, target_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    orgId,
    "Задача недели: Чистый код без пропусков",
    "Закройте текущую учебную неделю со 100% посещаемостью и сдайте активное домашнее задание до дедлайна.",
    "challenge",
    60,
    nowIso,
    in7,
    1,
  );
  insert(
    `INSERT INTO academy_events (org_id, title, description, event_type, xp_reward, starts_at, ends_at, target_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    orgId,
    "Турнир проектов Eduverse Sprint",
    "Опубликуйте или обновите проект в своём портфолио, приложив описание технологий и рабочую ссылку.",
    "tournament",
    100,
    nowIso,
    in14,
    1,
  );
  insert(
    `INSERT INTO academy_events (org_id, title, description, event_type, xp_reward, starts_at, ends_at, target_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    orgId,
    "Сезонная цель: Мастер модулей",
    "Завершите не менее одного нового модуля курса в текущем учебном сезоне.",
    "season",
    80,
    nowIso,
    in30,
    1,
  );
}

export const GET = route({ permission: "achievements.view" }, async (_req, { user, orgId }) => {
  if (!orgId) return { items: [], leaderboard: [], myStudentId: null };
  ensureStarterEvents(orgId);

  const sRow = user.role === "STUDENT" ? studentOf(user.id) : undefined;
  const events = all<{
    id: number;
    title: string;
    description: string;
    event_type: string;
    xp_reward: number;
    starts_at: string;
    ends_at: string;
    group_id: number | null;
    group_name: string | null;
    participants: number;
    completed_count: number;
  }>(
    `SELECT e.id, e.title, e.description, e.event_type, e.xp_reward, e.starts_at, e.ends_at, e.group_id,
            g.name AS group_name,
            (SELECT COUNT(*) FROM academy_participations ap WHERE ap.event_id = e.id) AS participants,
            (SELECT COUNT(*) FROM academy_participations ap WHERE ap.event_id = e.id AND ap.status = 'completed') AS completed_count
     FROM academy_events e
     LEFT JOIN groups g ON g.id = e.group_id
     WHERE e.org_id = ?
     ORDER BY e.ends_at ASC, e.id DESC`,
    orgId,
  );

  const myParts = sRow
    ? new Map(
        all<{ event_id: number; status: string; xp_awarded: number; joined_at: string; completed_at: string | null }>(
          "SELECT event_id, status, xp_awarded, joined_at, completed_at FROM academy_participations WHERE student_id = ?",
          sRow.id,
        ).map((p) => [p.event_id, p]),
      )
    : new Map();

  const items = events.map((ev) => ({
    ...ev,
    myParticipation: myParts.get(ev.id) ?? null,
  }));

  const leaderboard = all<{ student_id: number; full_name: string; completed: number; event_xp: number }>(
    `SELECT s.id AS student_id, u.full_name,
            COUNT(CASE WHEN ap.status = 'completed' THEN 1 END) AS completed,
            COALESCE(SUM(ap.xp_awarded), 0) AS event_xp
     FROM students s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN academy_participations ap ON ap.student_id = s.id
     WHERE s.org_id = ?
     GROUP BY s.id
     HAVING event_xp > 0 OR completed > 0
     ORDER BY event_xp DESC, completed DESC, u.full_name ASC
     LIMIT 10`,
    orgId,
  );

  return {
    items,
    leaderboard,
    myStudentId: sRow?.id ?? null,
    canManage: isAdmin(user) || user.role === "TEACHER",
  };
});

export const POST = route({ permission: "assignments.manage" }, async (req, { user, orgId, ip }) => {
  if (!orgId) throw badRequest("Не выбран центр");
  const body = validate(createSchema, await readJson(req));
  const now = new Date();
  const ends = new Date(now.getTime() + body.daysDuration * 86400_000).toISOString();
  const id = insert(
    `INSERT INTO academy_events (org_id, title, description, event_type, xp_reward, starts_at, ends_at, group_id, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    orgId,
    body.title,
    body.description,
    body.eventType,
    body.xpReward,
    now.toISOString(),
    ends,
    body.groupId ?? null,
    user.id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "academy.event.create", entityType: "academy_event", entityId: id, ip });
  return { id };
});
