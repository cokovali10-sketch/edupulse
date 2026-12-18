import { route } from "@/lib/api";
import { completeSession } from "@/lib/attendance";
import { sessionDetail } from "@/lib/session";

export const POST = route<{ id: string }>({ permission: "attendance.mark" }, async (req, { user, params, ip }) => {
  const sessionId = Number(params.id);
  const res = completeSession(user, sessionId, ip);
  return { ...res, detail: sessionDetail(sessionId) };
});
