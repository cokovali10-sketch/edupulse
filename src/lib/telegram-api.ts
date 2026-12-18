import { all, run, get } from "./db";

const API_ROOT = "https://api.telegram.org";

export function botToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

export function telegramConfigured(): boolean {
  return botToken().length > 0;
}

/** Calls a Telegram Bot API method. Returns { ok, result?, description? } and never throws. */
export async function tgCall<T = unknown>(
  method: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 10000,
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = botToken();
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN не настроен" };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_ROOT}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
    return { ok: Boolean(json.ok), result: json.result, description: json.description };
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : "network error" };
  }
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options: { reply_markup?: unknown; disable_notification?: boolean } = {},
): Promise<{ ok: boolean; error?: string }> {
  const res = await tgCall("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    disable_web_page_preview: true,
    ...options,
  });
  return res.ok ? { ok: true } : { ok: false, error: res.description || "Telegram API error" };
}

/**
 * Sends queued TELEGRAM notifications. Marks each row SENT or FAILED.
 * Safe to call repeatedly: a conditional UPDATE claims the row first, so two
 * concurrent workers can never send the same notification twice.
 */
export async function deliverTelegramQueue(limit = 25): Promise<{ sent: number; failed: number; skipped: number }> {
  if (!telegramConfigured()) return { sent: 0, failed: 0, skipped: 0 };
  const rows = all<{ id: number; user_id: number; title: string; body: string | null; org_id: number }>(
    `SELECT id, user_id, title, body, org_id FROM notifications
     WHERE channel = 'TELEGRAM' AND status IN ('QUEUED','FAILED') AND (error IS NULL OR error NOT LIKE 'blocked:%')
     ORDER BY id ASC LIMIT ?`,
    limit,
  );
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const n of rows) {
    // Atomically claim the notification (prevents double sends).
    const claim = run(
      "UPDATE notifications SET status = 'SENT', sent_at = ? WHERE id = ? AND status IN ('QUEUED','FAILED')",
      new Date().toISOString(),
      n.id,
    );
    if (claim.changes === 0) {
      skipped++;
      continue;
    }
    const acc = get<{ chat_id: string; is_active: number }>(
      "SELECT chat_id, is_active FROM telegram_accounts WHERE user_id = ? AND is_active = 1",
      n.user_id,
    );
    if (!acc) {
      run("UPDATE notifications SET status = 'FAILED', error = 'no telegram account' WHERE id = ?", n.id);
      failed++;
      continue;
    }
    const res = await sendTelegramMessage(acc.chat_id, n.body ? `${n.title}\n\n${n.body}` : n.title);
    if (res.ok) {
      sent++;
    } else {
      failed++;
      const err = (res.error || "unknown").slice(0, 300);
      run(
        "UPDATE notifications SET status = 'FAILED', error = ?, sent_at = NULL WHERE id = ?",
        err.toLowerCase().includes("blocked") || err.includes("403") ? `blocked: ${err}` : err,
        n.id,
      );
    }
  }
  return { sent, failed, skipped };
}

/** Fire-and-forget queue processing (no-op when the bot token is not configured). */
export function kickTelegramQueue() {
  if (!telegramConfigured()) return;
  setTimeout(() => {
    deliverTelegramQueue().catch((e) => console.error("[telegram] queue", e));
  }, 0);
}
