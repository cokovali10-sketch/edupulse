import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { get, insert } from "@/lib/db";
import { studentOf } from "@/lib/access";
import { evaluateAchievements } from "@/lib/gamification";
import { syncProjectXp } from "@/lib/portfolio";
import { audit } from "@/lib/audit";

const urlField = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Ссылка должна начинаться с http:// или https://")
  .optional()
  .nullable();

const projectSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  category: z.string().trim().max(60).optional().nullable(),
  githubUrl: urlField,
  demoUrl: urlField,
  imageUrl: urlField,
  technologies: z.string().trim().max(300).optional().nullable(),
  courseId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  isVisible: z.boolean().optional(),
});

export const POST = route({ permission: "portfolio.manageOwn" }, async (req, { user, ip }) => {
  const s = studentOf(user.id);
  if (!s) throw forbidden("Только ученик может добавлять проекты в своё портфолио");
  if (user.role !== "STUDENT") throw forbidden();
  const body = validate(projectSchema, await readJson(req));
  const p = get<{ id: number }>("SELECT id FROM portfolios WHERE student_id = ?", s.id);
  if (!p) throw badRequest("Портфолио не найдено");
  if (body.courseId) {
    const c = get<{ org_id: number }>("SELECT org_id FROM courses WHERE id = ?", body.courseId);
    if (!c || c.org_id !== s.org_id) throw badRequest("Курс не найден");
  }
  const id = insert(
    `INSERT INTO portfolio_projects (portfolio_id, title, description, category, github_url, demo_url, image_url, technologies, course_id, status, is_visible)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    p.id,
    body.title,
    body.description ?? null,
    body.category ?? null,
    body.githubUrl || null,
    body.demoUrl || null,
    body.imageUrl || null,
    body.technologies ?? null,
    body.courseId ?? null,
    body.status ?? "DRAFT",
    body.isVisible === false ? 0 : 1,
  );
  const status = body.status ?? "DRAFT";
  const visible = body.isVisible !== false;
  const xp = syncProjectXp({
    orgId: s.org_id,
    userId: user.id,
    projectId: id,
    title: body.title,
    reward: status === "PUBLISHED" && visible,
    actorId: user.id,
    actorName: user.name,
  });
  const newAchievements = evaluateAchievements(s.id, s.org_id);
  audit({ orgId: s.org_id, actorId: user.id, actorName: user.name, action: "portfolio.project.create", entityType: "portfolio_project", entityId: id, meta: { title: body.title, status }, ip });
  return { id, xpAwarded: xp.xpAwarded, newAchievements };
});
