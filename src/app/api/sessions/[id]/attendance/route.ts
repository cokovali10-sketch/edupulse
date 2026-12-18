import { z } from "zod";
import { route, readJson, validate } from "@/lib/api";
import { saveAttendance, ATTENDANCE_STATUSES } from "@/lib/attendance";
import { sessionDetail } from "@/lib/session";

const schema = z.object({
  marks: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        status: z.enum(ATTENDANCE_STATUSES),
        note: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .min(1)
    .max(200),
});

export const POST = route<{ id: string }>({ permission: "attendance.mark" }, async (req, { user, params, ip }) => {
  const sessionId = Number(params.id);
  const body = validate(schema, await readJson(req));
  const results = saveAttendance({ user, sessionId, marks: body.marks, ip });
  return { results, detail: sessionDetail(sessionId) };
});
