import { NextResponse } from "next/server";
import { handleTelegramUpdate } from "@/lib/telegram-bot";

/**
 * Telegram webhook endpoint. Register with:
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<APP_URL>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
 * The secret is verified against the X-Telegram-Bot-Api-Secret-Token header.
 */
export async function POST(req: Request) {
  const secret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  // Without a configured secret anyone could post fake updates: refuse instead of accepting them.
  if (!secret) return NextResponse.json({ ok: false, error: "Telegram webhook secret is not configured" }, { status: 403 });
  const got = req.headers.get("x-telegram-bot-api-secret-token") || "";
  if (got !== secret) return NextResponse.json({ ok: false }, { status: 401 });
  let update: Record<string, unknown>;
  try {
    update = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // Respond immediately; process asynchronously.
  void handleTelegramUpdate(update).catch((e) => console.error("[telegram webhook]", e));
  return NextResponse.json({ ok: true });
}
