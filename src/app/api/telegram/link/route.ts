import { route } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { generateLinkCode, getBotUsername } from "@/lib/telegram-bot";
import { telegramConfigured } from "@/lib/telegram-api";

export const GET = route({ permission: "telegram.link" }, async (_req, { user }) => {
  const acc = get<{ chat_id: string; username: string | null; created_at: string; is_active: number }>(
    "SELECT chat_id, username, created_at, is_active FROM telegram_accounts WHERE user_id = ?",
    user.id,
  );
  const active = acc && acc.is_active ? acc : null;
  const username = telegramConfigured() ? await getBotUsername() : null;
  const nowIso = new Date().toISOString();
  const pendingRow = !active
    ? get<{ code: string; expires_at: string }>(
        "SELECT code, expires_at FROM telegram_link_codes WHERE user_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1",
        user.id,
        nowIso,
      )
    : undefined;
  const recentDeliveries = all<{ id: number; type: string; title: string; status: string; created_at: string; sent_at: string | null; error: string | null }>(
    "SELECT id, type, title, status, created_at, sent_at, error FROM notifications WHERE user_id = ? AND channel = 'TELEGRAM' ORDER BY id DESC LIMIT 10",
    user.id,
  );
  return {
    configured: telegramConfigured(),
    botUsername: username,
    account: active ? { username: active.username, chatId: `…${active.chat_id.slice(-4)}`, linkedAt: active.created_at } : null,
    lastCode: pendingRow
      ? {
          code: pendingRow.code,
          expiresAt: pendingRow.expires_at,
          deepLink: username ? `https://t.me/${username}?start=link_${pendingRow.code}` : null,
        }
      : null,
    recentDeliveries,
  };
});

export const POST = route({ permission: "telegram.link", limit: 20 }, async (_req, { user }) => {
  const { code, expiresAt } = generateLinkCode(user.id);
  const username = telegramConfigured() ? await getBotUsername() : null;
  const deepLink = username ? `https://t.me/${username}?start=link_${code}` : null;
  return { code, expiresAt, deepLink, botUsername: username, configured: telegramConfigured() };
});

export const DELETE = route({ permission: "telegram.link" }, async (_req, { user }) => {
  run("DELETE FROM telegram_accounts WHERE user_id = ?", user.id);
  return { unlinked: true };
});
