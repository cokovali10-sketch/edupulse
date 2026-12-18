import { run, get, all } from "./db";
import { getOrgSettings } from "./settings";
import { kickTelegramQueue, telegramConfigured } from "./telegram-api";

export interface NotifyInput {
  orgId: number;
  userId: number;
  type: string;
  title: string;
  body?: string;
  /** Stable key: notifications with the same key are never duplicated. */
  dedupeKey: string;
  /** Force-enable/disable the Telegram copy; by default it follows organisation settings. */
  telegram?: boolean;
}

function telegramAllowedForType(type: string, s: ReturnType<typeof getOrgSettings>): boolean {
  if (!s.telegram.enabled) return false;
  const t = type.toUpperCase();
  if (t.startsWith("ABSENT") || t.startsWith("ATTENDANCE")) return s.telegram.notifyAbsences;
  if (t.startsWith("ACHIEVEMENT")) return s.telegram.notifyAchievements;
  if (t.startsWith("SCHEDULE")) return s.telegram.notifySchedule;
  if (t.startsWith("ASSIGNMENT")) return s.telegram.notifyAssignments;
  return true;
}

/**
 * Creates an in-app notification and (when allowed) queues a Telegram copy.
 * Idempotent: dedupe_key has a UNIQUE constraint, so repeated events never spam the user.
 */
export function notifyUser(input: NotifyInput): { inApp: boolean; telegramQueued: boolean } {
  const now = new Date().toISOString();
  const inApp = run(
    `INSERT OR IGNORE INTO notifications (org_id, user_id, type, title, body, channel, status, dedupe_key, sent_at, created_at)
     VALUES (?, ?, ?, ?, ?, 'IN_APP', 'SENT', ?, ?, ?)`,
    input.orgId,
    input.userId,
    input.type,
    input.title,
    input.body ?? null,
    `${input.dedupeKey}:inapp`,
    now,
    now,
  );
  let telegramQueued = false;
  try {
    const settings = getOrgSettings(input.orgId);
    const wantTg = input.telegram ?? telegramAllowedForType(input.type, settings);
    const acc = wantTg
      ? get<{ id: number }>("SELECT id FROM telegram_accounts WHERE user_id = ? AND is_active = 1", input.userId)
      : undefined;
    if (wantTg && acc) {
      const tg = run(
        `INSERT OR IGNORE INTO notifications (org_id, user_id, type, title, body, channel, status, dedupe_key, created_at)
         VALUES (?, ?, ?, ?, ?, 'TELEGRAM', 'QUEUED', ?, ?)`,
        input.orgId,
        input.userId,
        input.type,
        input.title,
        input.body ?? null,
        `${input.dedupeKey}:tg`,
        now,
      );
      telegramQueued = tg.changes > 0;
      if (telegramQueued && telegramConfigured()) kickTelegramQueue();
    }
  } catch (e) {
    console.error("[notify] telegram queue failed", e);
  }
  return { inApp: inApp.changes > 0, telegramQueued };
}

export function unreadCount(userId: number): number {
  const row = get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND channel = 'IN_APP' AND read_at IS NULL",
    userId,
  );
  return row?.c ?? 0;
}

export function listNotifications(userId: number, opts: { limit?: number } = {}) {
  return all<{
    id: number;
    type: string;
    title: string;
    body: string | null;
    read_at: string | null;
    created_at: string;
  }>(
    `SELECT id, type, title, body, read_at, created_at FROM notifications
     WHERE user_id = ? AND channel = 'IN_APP' ORDER BY id DESC LIMIT ?`,
    userId,
    opts.limit ?? 30,
  );
}
