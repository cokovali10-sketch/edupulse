import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { roleHasPermission } from "@/lib/rbac";
import { deliverTelegramQueue, telegramConfigured } from "@/lib/telegram-api";
import { queueUpcomingReminders } from "@/lib/telegram-bot";

/**
 * Queue worker endpoint (for cron / serverless schedulers).
 * Auth: header `x-cron-secret: <CRON_SECRET>` OR an authenticated admin session.
 * Safe to call often: sends are deduplicated & atomically claimed.
 */
export async function POST(req: Request) {
  const secret = (process.env.CRON_SECRET || "").trim();
  const header = (req.headers.get("x-cron-secret") || "").trim();
  let allowed = Boolean(secret && header && secret === header);
  if (!allowed) {
    const user = await getSessionUser();
    allowed = Boolean(user && user.role === "SUPER_ADMIN") || Boolean(user && roleHasPermission(user.role, "settings.manage"));
  }
  if (!allowed) return NextResponse.json({ ok: false, error: "Недостаточно прав" }, { status: 403 });
  const queuedReminders = queueUpcomingReminders(90);
  const delivered = await deliverTelegramQueue(50);
  return NextResponse.json({ ok: true, data: { configured: telegramConfigured(), queuedReminders, ...delivered } });
}
