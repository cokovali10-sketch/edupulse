import { route } from "@/lib/api";
import { get, run } from "@/lib/db";
import { generateLinkCode, getBotUsername } from "@/lib/telegram-bot";
import { telegramConfigured } from "@/lib/telegram-api";
import { getSessionUser } from "@/lib/auth";

export const GET = route({ permission: "telegram.link" }, async (_req, { user }) => {
  const acc = get<{ chat_id: string; username: string | null; created_at: string; is_active: number }>(
    "SELECT chat_id, username, created_at, is_active FROM telegram_accounts WHERE user_id = ?",
    user.id,
  );
  const active = acc && acc.is_active ? acc : null;
  const username = telegramConfigured() ? await getBotUsername() : null;
  return {
    configured: telegramConfigured(),
    botUsername: username,
    account: active ? { username: active.username, chatId: `…${active.chat_id.slice(-4)}`, linkedAt: active.created_at } : null,
    lastCode: null,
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
