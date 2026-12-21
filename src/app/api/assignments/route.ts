import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, insert } from "@/lib/db";
import { assertGroupAccess, assertStudentAccess, accessibleStudentIds } from "@/lib/access";
import { notifyUser } from "@/lib/notifications";
import { audit } from "@/lib/audit";

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Некорректная дата");
const createSchema = z.object({
  groupId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  dueAt: isoDate.optional().nullable(),
  resourceUrl: z.string().trim().max(500).optional().nullable(),
  xpReward: z.coerce.number().int().min(0).max(500).optional(),
  isPublished: z.boolean().optional(),
});

export const GET = route({ permission: "assignments.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const studentIdParam = Number(url.searchParams.get("studentId")) || null;
  const groupId = Number(url.searchParams.get("groupId")) || null;
  const isStudentView = user.role === "STUDENT" || user.role === "PARENT" || studentIdParam;

  if (isStudentView) {
    let ids: number[];
    if (studentIdParam) {
      assertStudentAccess(user, studentIdParam);
      ids = [studentIdParam];
    } else if (user.role === "STUDENT" || user.role === "PARENT") {
      ids = accessibleStudentIds(user);
    } else {
      throw badRequest("Укажите studentId");
    }
    if (ids.length === 0) return { items: [] };
    const ph = ids.map(() => "?").join(",");
    const items = all<{
      id: number;
      student_id: number;
      student_name: string;
      title: string;
      description: string | null;
      resource_url: string | null;
      due_at: string | null;
      xp_reward: number;
      group_name: string;
      group_id: number;
      course_color: string | null;
      submission_id: number | null;
      submission_status: string | null;
      score: number | null;
      feedback: string | null;
      submitted_at: string | null;
      link_url: string | null;
      content: string | null;
    }>(
      `SELECT a.id, st.id AS student_id, su.full_name AS student_name, a.title, a.description, a.resource_url, a.due_at, a.xp_reward,
              g.name AS group_name, g.id AS group_id, c.color AS course_color,
              sub.id AS submission_id, sub.status AS submission_status, sub.score, sub.feedback, sub.submitted_at, sub.link_url, sub.content
       FROM assignments a JOIN groups g ON g.id = a.group_id LEFT JOIN courses c ON c.id = g.course_id
       JOIN group_members gm ON gm.group_id = a.group_id AND gm.student_id IN (${ph})
       JOIN students st ON st.id = gm.student_id JOIN users su ON su.id = st.user_id
       LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = st.id
       WHERE a.is_published = 1 ORDER BY (a.due_at IS NULL), a.due_at ASC`,
      ...ids,
    );
    return { items };
  }

  // Staff view: assignments of visible groups + submission counters.
  let gids: number[];
  if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
    gids = groupId ? [assertGroupAccess(user, groupId).id] : all<{ id: number }>("SELECT id FROM groups WHERE org_id = ?", orgId).map((g) => g.id);
  } else if (user.role === "TEACHER") {
    gids = groupId ? [assertGroupAccess(user, groupId).id] : all<{ id: number }>("SELECT g.id FROM groups g JOIN teachers t ON t.id = g.teacher_id WHERE t.user_id = ?", user.id).map((g) => g.id);
  } else throw forbidden();
  if (gids.length === 0) return { items: [] };
  const ph = gids.map(() => "?").join(",");
  const items = all<{
    id: number;
    title: string;
    description: string | null;
    resource_url: string | null;
    due_at: string | null;
    xp_reward: number;
    is_published: number;
    created_at: string;
    group_id: number;
    group_name: string;
    course_color: string | null;
    members: number;
    submitted: number;
    reviewed: number;
  }>(
    `SELECT a.id, a.title, a.description, a.resource_url, a.due_at, a.xp_reward, a.is_published, a.created_at, g.id AS group_id, g.name AS group_name, c.color AS course_color,
            (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = a.group_id) AS members,
            (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submitted,
            (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id AND s.status = 'REVIEWED') AS reviewed
     FROM assignments a JOIN groups g ON g.id = a.group_id LEFT JOIN courses c ON c.id = g.course_id
     WHERE a.group_id IN (${ph}) ORDER BY (a.due_at IS NULL), a.due_at DESC LIMIT 200`,
    ...gids,
  );
  return { items };
});

export const POST = route({ permission: "assignments.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  const g = assertGroupAccess(user, body.groupId);
  if (body.dueAt && Number.isNaN(Date.parse(body.dueAt))) throw badRequest("Некорректный дедлайн");
  const isPublished = body.isPublished !== false;
  const id = insert(
    "INSERT INTO assignments (org_id, group_id, course_id, title, description, resource_url, due_at, xp_reward, created_by, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    orgId,
    g.id,
    g.course_id,
    body.title,
    body.description ?? null,
    body.resourceUrl || null,
    body.dueAt ? new Date(body.dueAt).toISOString() : null,
    body.xpReward ?? 20,
    user.id,
    isPublished ? 1 : 0,
  );
  if (isPublished) {
    const tz = get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
    const members = all<{ user_id: number }>(
      "SELECT s.user_id FROM group_members gm JOIN students s ON s.id = gm.student_id WHERE gm.group_id = ?",
      g.id,
    );
    for (const m of members) {
      notifyUser({
        orgId,
        userId: m.user_id,
        type: "ASSIGNMENT_NEW",
        title: `Новое задание: ${body.title}`,
        body: `Группа «${g.name}». ${body.dueAt ? `Срок сдачи: ${new Date(body.dueAt).toLocaleString("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (${tz}).` : "Без срока сдачи."} Награда: ${body.xpReward ?? 20} XP.`,
        dedupeKey: `assignment:${id}:${m.user_id}`,
      });
    }
  }
  audit({ orgId, actorId: user.id, actorName: user.name, action: "assignment.create", entityType: "assignment", entityId: id, meta: { groupId: g.id, title: body.title }, ip });
  return { id };
});
