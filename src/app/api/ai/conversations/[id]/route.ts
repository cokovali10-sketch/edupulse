import { route, notFound } from "@/lib/api";
import { all, get, run, parseJson } from "@/lib/db";

function owned(userId: number, id: number) {
  const c = get<{ id: number; title: string; user_id: number; created_at: string; updated_at: string }>(
    "SELECT id, title, user_id, created_at, updated_at FROM ai_conversations WHERE id = ?",
    id,
  );
  if (!c || c.user_id !== userId) throw notFound("Диалог не найден");
  return c;
}

export const GET = route<{ id: string }>({ permission: "ai.use" }, async (_req, { user, params }) => {
  const c = owned(user.id, Number(params.id));
  const messages = all<{ id: number; role: string; content: string; tool_calls: string | null; created_at: string }>(
    "SELECT id, role, content, tool_calls, created_at FROM ai_messages WHERE conversation_id = ? AND role IN ('user','assistant') ORDER BY id ASC",
    c.id,
  ).map((m) => ({ ...m, tool_calls: parseJson<unknown[]>(m.tool_calls, []) }));
  return { conversation: { id: c.id, title: c.title }, messages };
});

export const DELETE = route<{ id: string }>({ permission: "ai.use" }, async (_req, { user, params }) => {
  const c = owned(user.id, Number(params.id));
  run("DELETE FROM ai_conversations WHERE id = ?", c.id);
  return { deleted: true };
});
