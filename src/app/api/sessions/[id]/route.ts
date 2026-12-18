import { route } from "@/lib/api";
import { assertSessionAccess } from "@/lib/access";
import { sessionDetail } from "@/lib/session";

export const GET = route<{ id: string }>({ permission: "attendance.view" }, async (_req, { user, params }) => {
  const sessionId = Number(params.id);
  assertSessionAccess(user, sessionId);
  return sessionDetail(sessionId);
});
