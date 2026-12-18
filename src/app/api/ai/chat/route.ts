import { z } from "zod";
import { route, readJson, validate } from "@/lib/api";
import { runAssistant } from "@/lib/ai/assistant";

const schema = z.object({
  conversationId: z.coerce.number().int().positive().nullable().optional(),
  message: z.string().trim().min(1, "Введите сообщение").max(4000),
});

export const POST = route({ permission: "ai.use", limit: 30 }, async (req, { user }) => {
  const body = validate(schema, await readJson(req));
  return runAssistant(user, { conversationId: body.conversationId ?? null, message: body.message });
});
