import { route } from "@/lib/api";
import { all } from "@/lib/db";

export const GET = route({ permission: "ai.use" }, async (_req, { user }) => {
  const items = all<{ id: number; title: string; created_at: string; updated_at: string; messages: number }>(
    `SELECT c.id, c.title, c.created_at, c.updated_at, (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS messages
     FROM ai_conversations c WHERE c.user_id = ? ORDER BY c.updated_at DESC LIMIT 50`,
    user.id,
  );
  return { items };
});
