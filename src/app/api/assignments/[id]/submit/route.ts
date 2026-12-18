import { z } from "zod";
import { route, readJson, validate, notFound, forbidden, badRequest } from "@/lib/api";
import { get, insert, run } from "@/lib/db";
import { studentOf } from "@/lib/access";
import { notifyUser } from "@/lib/notifications";

const schema = z.object({
  content: z.string().trim().max(5000).optional().nullable(),
  linkUrl: z.string().trim().url("Некорректная ссылка").max(500).optional().nullable().or(z.literal("")),
});

export const POST = route<{ id: string }>({ permission: "assignments.submit" }, async (req, { user, params }) => {
  if (user.role !== "STUDENT") throw forbidden("Сдавать задания могут только ученики");
  const s = studentOf(user.id);
  if (!s) throw forbidden("Профиль ученика не найден");
  const assignmentId = Number(params.id);
  const a = get<{ id: number; group_id: number; title: string; is_published: number; xp_reward: number }>(
    "SELECT id, group_id, title, is_published, xp_reward FROM assignments WHERE id = ?",
    assignmentId,
  );
  if (!a || !a.is_published) throw notFound("Задание не найдено");
  if (!get("SELECT 1 AS x FROM group_members WHERE group_id = ? AND student_id = ?", a.group_id, s.id)) throw forbidden("Задание не относится к вашей группе");
  const body = validate(schema, await readJson(req));
  if (!body.content && !body.linkUrl) throw badRequest("Добавьте текст решения или ссылку");
  const existing = get<{ id: number; status: string }>("SELECT id, status FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?", assignmentId, s.id);
  if (existing?.status === "REVIEWED") throw badRequest("Задание уже проверено преподавателем");
  const now = new Date().toISOString();
  let submissionId: number;
  if (existing) {
    run(
      "UPDATE assignment_submissions SET content = ?, link_url = ?, status = 'SUBMITTED', submitted_at = ?, score = NULL, feedback = NULL, reviewed_at = NULL, reviewed_by = NULL WHERE id = ?",
      body.content ?? null,
      body.linkUrl || null,
      now,
      existing.id,
    );
    submissionId = existing.id;
  } else {
    submissionId = insert(
      "INSERT INTO assignment_submissions (assignment_id, student_id, content, link_url, status, submitted_at) VALUES (?, ?, ?, ?, 'SUBMITTED', ?)",
      assignmentId,
      s.id,
      body.content ?? null,
      body.linkUrl || null,
      now,
    );
  }
  const teacher = get<{ user_id: number }>(
    "SELECT t.user_id FROM groups g JOIN teachers t ON t.id = g.teacher_id WHERE g.id = ?",
    a.group_id,
  );
  if (teacher) {
    notifyUser({
      orgId: s.org_id,
      userId: teacher.user_id,
      type: "ASSIGNMENT_SUBMITTED",
      title: `Новое решение: «${a.title}»`,
      body: `${s.full_name ?? "Ученик"} сдал(а) задание. Проверьте его в разделе «Задания».`,
      dedupeKey: `submission:${submissionId}:${now}:${teacher.user_id}`,
    });
  }
  return { submissionId, status: "SUBMITTED" };
});
