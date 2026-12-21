import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { assertStudentAccess, studentOf, isAdmin } from "@/lib/access";
import { roleHasPermission } from "@/lib/rbac";
import { notifyUser } from "@/lib/notifications";
import { audit } from "@/lib/audit";

function loadPortfolio(studentId: number) {
  return get<{ id: number; student_id: number; slug: string; headline: string | null; bio: string | null; is_public: number; updated_at: string }>(
    "SELECT * FROM portfolios WHERE student_id = ?",
    studentId,
  );
}

export const GET = route({}, async (req, { user }) => {
  const canOwn = roleHasPermission(user.role, "portfolio.manageOwn");
  const canViewAny = roleHasPermission(user.role, "portfolio.viewAny");
  const canModerate = roleHasPermission(user.role, "portfolio.moderate");
  if (!canOwn && !canViewAny && !canModerate) throw forbidden("Недостаточно прав для просмотра портфолио");

  const url = new URL(req.url);
  const requested = Number(url.searchParams.get("studentId")) || null;
  // Students always see only their own portfolio; staff/parents may pass studentId.
  if (requested && user.role !== "STUDENT") {
    if (!canViewAny && !canModerate && !isAdmin(user)) throw forbidden();
    assertStudentAccess(user, requested);
  }
  const studentId = user.role === "STUDENT" ? studentOf(user.id)?.id ?? 0 : requested ?? 0;
  if (!studentId) throw badRequest("Укажите studentId");
  const p = loadPortfolio(studentId);
  if (!p) throw badRequest("Портфолио не найдено");
  const studentRow = get<{ org_id: number; user_id: number; full_name: string; grade: string | null }>(
    "SELECT s.org_id, s.user_id, u.full_name, s.grade FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?",
    studentId,
  );
  const orgId = studentRow?.org_id ?? 0;
  const projects = all<{
    id: number;
    title: string;
    description: string | null;
    category: string | null;
    github_url: string | null;
    demo_url: string | null;
    image_url: string | null;
    technologies: string | null;
    course_id: number | null;
    status: string;
    is_visible: number;
    created_at: string;
    updated_at: string;
    course: string | null;
    course_color: string | null;
  }>(
    `SELECT pp.id, pp.title, pp.description, pp.category, pp.github_url, pp.demo_url, pp.image_url, pp.technologies, pp.course_id, pp.status, pp.is_visible, pp.created_at, pp.updated_at, c.title AS course, c.color AS course_color
     FROM portfolio_projects pp LEFT JOIN courses c ON c.id = pp.course_id WHERE pp.portfolio_id = ? ORDER BY pp.created_at DESC`,
    p.id,
  );
  const courses = all<{ id: number; title: string }>("SELECT id, title FROM courses WHERE org_id = ? AND is_published = 1 ORDER BY title", orgId);
  const achievements = all<{ id: number; name: string; description: string; icon: string; rarity: string; awarded_at: string }>(
    `SELECT a.id, a.name, a.description, a.icon, a.rarity, sa.awarded_at
     FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id
     WHERE sa.student_id = ? ORDER BY sa.awarded_at DESC LIMIT 12`,
    studentId,
  );
  const completedCourses = all<{ id: number; title: string; color: string; modules_done: number; modules_total: number }>(
    `SELECT c.id, c.title, c.color,
            (SELECT COUNT(*) FROM module_completions mc JOIN course_modules m ON m.id = mc.module_id WHERE mc.student_id = ? AND m.course_id = c.id) AS modules_done,
            (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS modules_total
     FROM courses c WHERE c.id IN (SELECT DISTINCT g.course_id FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.student_id = ? AND g.course_id IS NOT NULL)
     ORDER BY c.title`,
    studentId,
    studentId,
  );
  return {
    portfolio: { ...p, studentName: studentRow?.full_name ?? null, grade: studentRow?.grade ?? null, publishRequested: p.is_public === 2, isPublic: p.is_public === 1 },
    projects,
    courses,
    achievements,
    completedCourses,
    canEdit: user.role === "STUDENT" && canOwn && studentOf(user.id)?.id === studentId,
    isModerator: canModerate,
  };
});

const patchSchema = z.object({
  studentId: z.coerce.number().int().positive().optional(),
  headline: z.string().trim().max(160).nullable().optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  isPublic: z.boolean().optional(),
  moderation: z.enum(["approve", "reject"]).optional(),
  reason: z.string().trim().max(500).optional(),
});

export const PATCH = route({}, async (req, { user, ip }) => {
  const canOwn = roleHasPermission(user.role, "portfolio.manageOwn");
  const isModerator = roleHasPermission(user.role, "portfolio.moderate");
  if (!canOwn && !isModerator) throw forbidden("Недостаточно прав для изменения портфолио");
  const body = validate(patchSchema, await readJson(req));
  let studentId: number;
  if (body.studentId && body.studentId !== (studentOf(user.id)?.id ?? -1)) {
    if (!isModerator) throw forbidden("Модерировать публикацию портфолио могут только уполномоченные сотрудники");
    assertStudentAccess(user, body.studentId);
    studentId = body.studentId;
  } else {
    const own = studentOf(user.id);
    if (!own) throw forbidden("Редактировать портфолио может только ученик или модератор");
    studentId = own.id;
  }
  const p = loadPortfolio(studentId);
  if (!p) throw badRequest("Портфолио не найдено");
  const orgId = get<{ org_id: number }>("SELECT org_id FROM students WHERE id = ?", studentId)!.org_id;

  let newState = p.is_public;
  if (body.moderation) {
    if (!isModerator) throw forbidden("Нет прав на модерацию");
    newState = body.moderation === "approve" ? 1 : 0;
    const studentUser = get<{ user_id: number }>("SELECT user_id FROM students WHERE id = ?", studentId)!.user_id;
    notifyUser({
      orgId,
      userId: studentUser,
      type: "PORTFOLIO_MODERATION",
      title: body.moderation === "approve" ? "Портфолио опубликовано" : "Публикация портфолио отклонена",
      body:
        body.moderation === "approve"
          ? "Ваше портфолио прошло модерацию и теперь доступно по публичной ссылке."
          : `Модератор вернул портфолио на доработку.${body.reason ? ` Причина: ${body.reason}` : " Проверьте описание и проекты."}`,
      dedupeKey: `portfolio-mod:${studentId}:${Date.now()}`,
    });
  } else if (body.isPublic !== undefined) {
    if (isModerator && user.role !== "STUDENT") {
      newState = body.isPublic ? 1 : 0;
    } else if (body.isPublic) {
      // Students cannot self-publish: this creates a moderation request.
      if (p.is_public === 1) newState = 1;
      else {
        newState = 2;
        const admins = all<{ id: number }>("SELECT id FROM users WHERE org_id = ? AND role IN ('ADMIN','SUPER_ADMIN') AND is_active = 1", orgId);
        const studentName = get<{ full_name: string }>("SELECT u.full_name FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?", studentId)?.full_name ?? "Ученик";
        for (const a of admins) {
          notifyUser({
            orgId,
            userId: a.id,
            type: "PORTFOLIO_REQUEST",
            title: "Запрос на публикацию портфолио",
            body: `${studentName} запрашивает публикацию портфолио. Проверьте содержание в разделе «Портфолио» → «Модерация».`,
            dedupeKey: `portfolio-req:${studentId}:${Date.now()}:${a.id}`,
          });
        }
      }
    } else {
      newState = 0; // student can always withdraw publication
    }
  }

  run(
    "UPDATE portfolios SET headline = ?, bio = ?, is_public = ?, updated_at = ? WHERE id = ?",
    body.headline !== undefined ? body.headline : p.headline,
    body.bio !== undefined ? body.bio : p.bio,
    newState,
    new Date().toISOString(),
    p.id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: body.moderation ? "portfolio.moderate" : "portfolio.update", entityType: "portfolio", entityId: p.id, meta: { studentId, is_public: newState }, ip });
  return { isPublic: newState === 1, publishRequested: newState === 2, state: newState };
});
