import { z } from "zod";
import { route, readJson, validate } from "@/lib/api";
import { run } from "@/lib/db";
import { listNotifications, unreadCount } from "@/lib/notifications";

export const GET = route({ permission: "notifications.view" }, async (req, { user }) => {
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 30));
  return { items: listNotifications(user.id, { limit }), unread: unreadCount(user.id) };
});

const schema = z.object({ id: z.coerce.number().int().positive().optional(), all: z.boolean().optional() });

export const POST = route({ permission: "notifications.view" }, async (req, { user }) => {
  const body = validate(schema, await readJson(req));
  const now = new Date().toISOString();
  if (body.all) {
    run("UPDATE notifications SET read_at = ?, status = 'READ' WHERE user_id = ? AND channel = 'IN_APP' AND read_at IS NULL", now, user.id);
  } else if (body.id) {
    run("UPDATE notifications SET read_at = ?, status = 'READ' WHERE id = ? AND user_id = ? AND channel = 'IN_APP'", now, body.id, user.id);
  }
  return { unread: unreadCount(user.id) };
});
