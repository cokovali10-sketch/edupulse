import { z } from "zod";
import { route, readJson, validate, notFound, forbidden, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { isAdmin, teacherOf } from "@/lib/access";
import { awardXp, evaluateAchievements, revokeXp, xpBalance } from "@/lib/gamification";
import { notifyUser } from "@/lib/notifications";
import { audit } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["REVIEWED", "RETURNED"]),
  score: z.coerce.number().int().min(0).max(100).nullable().optional(),
  feedback: z.string().trim().max(3000).optional().nullable(),
});

export const POST = route<{ id: string }>({ permission: "assignments.review" }, async (req, { user, params, ip }) => {
  const subId = Number(params.id);
  const sub = get<{
    id: number;
    assignment_id: number;
    student_id: number;
    status: string;
    org_id: number;
    group_id: number;
    title: string;
    xp_reward: number;
    student_user_id: number;
    student_name: string;
  }>(
    `SELECT sub.id, sub.assignment_id, sub.student_id, sub.status, a.org_id, a.group_id, a.title, a.xp_reward,
            st.user_id AS student_user_id, u.full_name AS student_name
     FROM assignment_submissions sub JOIN assignments a ON a.id = sub.assignment_id
     JOIN students st ON st.id = sub.student_id JOIN users u ON u.id = st.user_id WHERE sub.id = ?`,
    subId,
  );
  if (!sub) throw notFound("Решение не найдено");
  if (user.role === "ADMIN" && sub.org_id !== user.orgId) {
    throw forbidden("Задание относится к другому центру");
  }
  if (!isAdmin(user)) {
    const t = teacherOf(user.id);
    const owns = t && get("SELECT 1 AS x FROM groups WHERE id = ? AND teacher_id = ?", sub.group_id, t.id);
    if (!owns) throw forbidden("Задание относится к чужой группе");
  }
  const body = validate(schema, await readJson(req));
  if (body.status === "RETURNED" && !body.feedback) throw badRequest("Укажите комментарий, что нужно доработать");
  const now = new Date().toISOString();

  run(
    "UPDATE assignment_submissions SET status = ?, score = ?, feedback = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?",
    body.status,
    body.status === "REVIEWED" ? (body.score ?? null) : null,
    body.feedback ?? null,
    user.id,
    now,
    subId,
  );

  // XP ledger: award once when reviewed; revoke with a compensating entry when sent back.
  const active = get<{ id: number }>(
    `SELECT id FROM xp_transactions
     WHERE user_id = ? AND source_type = 'assignment' AND (source_id = ? OR source_id LIKE ?)
       AND revoked_at IS NULL AND compensates_id IS NULL
     ORDER BY id DESC LIMIT 1`,
    sub.student_user_id,
    String(subId),
    `${subId}#%`,
  );
  let xpAwarded = 0;
  let xpRevoked = false;
  if (body.status === "REVIEWED" && !active && sub.xp_reward > 0) {
    const res = awardXp({
      orgId: sub.org_id,
      userId: sub.student_user_id,
      amount: sub.xp_reward,
      reason: `Задание проверено: «${sub.title}»`,
      sourceType: "assignment",
      sourceId: String(subId),
      createdBy: user.id,
    });
    xpAwarded = res.awarded ? sub.xp_reward : 0;
  } else if (body.status === "RETURNED" && active) {
    revokeXp(active.id, user.id, user.name);
    xpRevoked = true;
  }
  evaluateAchievements(sub.student_id, sub.org_id);

  notifyUser({
    orgId: sub.org_id,
    userId: sub.student_user_id,
    type: "ASSIGNMENT_REVIEWED",
    title: body.status === "REVIEWED" ? `Задание проверено: «${sub.title}»` : `Задание возвращено на доработку: «${sub.title}»`,
    body: `${body.status === "REVIEWED" ? `Оценка: ${body.score ?? "—"}/100. ` : ""}${body.feedback ?? ""}${xpAwarded ? ` +${xpAwarded} XP` : ""}`.trim(),
    dedupeKey: `review:${subId}:${now}:${sub.student_user_id}`,
  });
  const parents = all<{ user_id: number }>(
    "SELECT p.user_id FROM parent_student_relations r JOIN parents p ON p.id = r.parent_id WHERE r.student_id = ?",
    sub.student_id,
  );
  for (const p of parents) {
    notifyUser({
      orgId: sub.org_id,
      userId: p.user_id,
      type: "ASSIGNMENT_REVIEWED",
      title: `Задание ребёнка проверено: «${sub.title}»`,
      body: `${sub.student_name}: оценка ${body.score ?? "—"}/100. ${body.feedback ?? ""}`.trim(),
      dedupeKey: `review-parent:${subId}:${now}:${p.user_id}`,
    });
  }
  audit({ orgId: sub.org_id, actorId: user.id, actorName: user.name, action: "submission.review", entityType: "submission", entityId: subId, meta: { status: body.status, score: body.score ?? null, xpAwarded, xpRevoked }, ip });
  return { reviewed: true, xpAwarded, xpRevoked, newBalance: xpBalance(sub.student_user_id) };
});
