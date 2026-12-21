import { route, badRequest } from "@/lib/api";
import { get } from "@/lib/db";
import { sendTelegramMessage, telegramConfigured } from "@/lib/telegram-api";

/** Sends a real test message to the caller's linked Telegram account and reports actual delivery result. */
export const POST = route({ permission: "telegram.link", limit: 10 }, async (_req, { user }) => {
  if (!telegramConfigured()) {
    throw badRequest("TELEGRAM_BOT_TOKEN не настроен на сервере — отправка невозможна");
  }
  const acc = get<{ chat_id: string; is_active: number }>(
    "SELECT chat_id, is_active FROM telegram_accounts WHERE user_id = ?",
    user.id,
  );
  if (!acc || !acc.is_active) {
    throw badRequest("Telegram не привязан к вашему аккаунту");
  }
  const res = await sendTelegramMessage(
    acc.chat_id,
    `✅ Тестовое уведомление EduPulse\n\nАккаунт: ${user.name}\nДоставка сообщений в Telegram работает корректно.`,
  );
  if (!res.ok) {
    throw badRequest(`Telegram не подтвердил доставку: ${res.error || "ошибка API"}`);
  }
  return { delivered: true };
});
