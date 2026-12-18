/**
 * EduPulse Telegram bot worker (long polling).
 *
 * Run:  npm run telegram
 * Env:  TELEGRAM_BOT_TOKEN (required), DATABASE_PATH, TELEGRAM_POLLING=0 to disable,
 *       TELEGRAM_POLL_TIMEOUT=25 (seconds), TELEGRAM_POLL_INTERVAL=1500 (ms between empty polls).
 *
 * The same handler is used by the webhook endpoint /api/telegram/webhook. Updates are
 * deduplicated by update_id in the telegram_updates table, so polling and webhook never
 * process the same message twice. Without TELEGRAM_BOT_TOKEN the worker exits cleanly
 * with a hint (the rest of the platform keeps working, notifications stay queued).
 */
import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.resolve(process.cwd(), file);
    if (!fs.existsSync(p)) continue;
    try {
      // Node 20.12+/24 built-in .env loader (no dotenv dependency).
      const loader = (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile;
      if (loader) loader(p);
    } catch {
      /* ignore malformed env files */
    }
  }
}

function log(...args: unknown[]) {
  console.log(`[bot ${new Date().toISOString()}]`, ...args);
}

async function main() {
  loadEnv();
  const { botToken, telegramConfigured, tgCall, deliverTelegramQueue } = await import("../src/lib/telegram-api");
  const { handleTelegramUpdate, queueUpcomingReminders, getBotUsername } = await import("../src/lib/telegram-bot");

  if (!telegramConfigured()) {
    console.error("TELEGRAM_BOT_TOKEN не задан. Добавьте токен в .env.local и перезапустите воркер: npm run telegram");
    process.exit(1);
  }
  if (process.env.TELEGRAM_POLLING === "0") {
    log("TELEGRAM_POLLING=0 — long polling отключён (используйте вебхук /api/telegram/webhook).");
    process.exit(0);
  }
  const pollTimeout = Math.max(0, Math.min(50, Number(process.env.TELEGRAM_POLL_TIMEOUT) || 25));
  const interval = Math.max(300, Number(process.env.TELEGRAM_POLL_INTERVAL) || 1500);
  const me = await getBotUsername();
  log(`Бот запущен${me ? `: @${me}` : ""}. Long polling, timeout=${pollTimeout}s.`);

  // If a webhook was previously set, getUpdates would fail with 409. Try to detect and explain.
  const info = await tgCall<{ url?: string }>("getWebhookInfo", {}, 8000);
  if (info.ok && info.result?.url) {
    log(`Внимание: у бота установлен вебхук ${info.result.url}. Long polling не будет получать обновления, пока вебхук активен.`);
    log("Удалите вебхук (deleteWebhook) или используйте только вебхук-режим.");
  }

  let offset = 0;
  let stopping = false;
  const stop = () => {
    stopping = true;
    log("Получен сигнал остановки, завершаю текущий цикл…");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  let lastMaintenance = 0;

  while (!stopping) {
    const res = await tgCall<{ update_id: number; [key: string]: unknown }[]>(
      "getUpdates",
      { offset, timeout: pollTimeout, allowed_updates: ["message", "edited_message"] },
      (pollTimeout + 10) * 1000,
    );
    if (!res.ok) {
      log("getUpdates error:", res.description || "unknown");
      // 409 = webhook active or another instance is polling; back off longer.
      await new Promise((r) => setTimeout(r, res.description?.includes("409") ? 15000 : 3000));
      continue;
    }
    const updates = res.result ?? [];
    for (const u of updates) {
      offset = Math.max(offset, Number(u.update_id) + 1);
      try {
        await handleTelegramUpdate(u);
      } catch (e) {
        log("update handler error:", e instanceof Error ? e.message : e);
      }
    }
    // Deliver queued notifications and enqueue "class starts soon" reminders every minute.
    if (Date.now() - lastMaintenance > 60_000) {
      lastMaintenance = Date.now();
      try {
        const queued = queueUpcomingReminders(90);
        const delivered = await deliverTelegramQueue(40);
        if (queued || delivered.sent || delivered.failed) {
          log(`queue: reminders +${queued}, sent ${delivered.sent}, failed ${delivered.failed}, skipped ${delivered.skipped}`);
        }
      } catch (e) {
        log("queue maintenance error:", e instanceof Error ? e.message : e);
      }
    }
    if (updates.length === 0) await new Promise((r) => setTimeout(r, interval));
  }
  log("Воркер остановлен.");
}

main().catch((e) => {
  console.error("[bot] fatal:", e);
  process.exit(1);
});
