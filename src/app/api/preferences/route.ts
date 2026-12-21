import { z } from "zod";
import { readJson, route, validate } from "@/lib/api";
import { get, run } from "@/lib/db";

const updateSchema = z.object({
  reduceMotion: z.boolean().optional(),
  compactSidebar: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
  notifyTelegram: z.boolean().optional(),
  savedFiltersJson: z.string().max(4000).optional(),
});

export const GET = route({}, async (_req, { user }) => {
  const row = get<{
    reduce_motion: number;
    compact_sidebar: number;
    notify_email: number;
    notify_telegram: number;
    saved_filters_json: string;
  }>("SELECT reduce_motion, compact_sidebar, notify_email, notify_telegram, saved_filters_json FROM user_preferences WHERE user_id = ?", user.id);

  return {
    reduceMotion: Boolean(row?.reduce_motion ?? 0),
    compactSidebar: Boolean(row?.compact_sidebar ?? 0),
    notifyEmail: row ? Boolean(row.notify_email) : true,
    notifyTelegram: row ? Boolean(row.notify_telegram) : true,
    savedFiltersJson: row?.saved_filters_json ?? "{}",
  };
});

export const PUT = route({}, async (req, { user }) => {
  const body = validate(updateSchema, await readJson(req));
  const cur = get<{
    reduce_motion: number;
    compact_sidebar: number;
    notify_email: number;
    notify_telegram: number;
    saved_filters_json: string;
  }>("SELECT reduce_motion, compact_sidebar, notify_email, notify_telegram, saved_filters_json FROM user_preferences WHERE user_id = ?", user.id);

  const reduceMotion = body.reduceMotion !== undefined ? (body.reduceMotion ? 1 : 0) : (cur?.reduce_motion ?? 0);
  const compactSidebar = body.compactSidebar !== undefined ? (body.compactSidebar ? 1 : 0) : (cur?.compact_sidebar ?? 0);
  const notifyEmail = body.notifyEmail !== undefined ? (body.notifyEmail ? 1 : 0) : (cur?.notify_email ?? 1);
  const notifyTelegram = body.notifyTelegram !== undefined ? (body.notifyTelegram ? 1 : 0) : (cur?.notify_telegram ?? 1);
  const savedFilters = body.savedFiltersJson ?? (cur?.saved_filters_json ?? "{}");

  run(
    `INSERT INTO user_preferences (user_id, reduce_motion, compact_sidebar, notify_email, notify_telegram, saved_filters_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       reduce_motion = excluded.reduce_motion,
       compact_sidebar = excluded.compact_sidebar,
       notify_email = excluded.notify_email,
       notify_telegram = excluded.notify_telegram,
       saved_filters_json = excluded.saved_filters_json,
       updated_at = datetime('now')`,
    user.id,
    reduceMotion,
    compactSidebar,
    notifyEmail,
    notifyTelegram,
    savedFilters,
  );

  return { ok: true };
});
