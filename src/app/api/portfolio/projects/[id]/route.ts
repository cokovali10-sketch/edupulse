import { z } from "zod";
import { route, readJson, validate, notFound, forbidden } from "@/lib/api";
import { get, run } from "@/lib/db";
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

const patchSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(3000).nullable().optional(),
  category: z.string().trim().max(60).nullable().optional(),
  githubUrl: urlField,
  demoUrl: urlField,
  imageUrl: urlField,
  technologies: z.string().trim().max(300).nullable().optional(),
  courseId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  isVisible: z.boolean().optional(),
});

function ownedProject(userId: number, role: string, projectId: number) {
  const s = studentOf(userId);
  if (!s || role !== "STUDENT") throw forbidden("Управлять проектами может только владелец портфолио");
  const pr = get<{
    id: number;
    portfolio_id: number;
    student_id: number;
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
    org_id: number;
  }>(
    `SELECT pp.*, st.org_id, st.id AS student_id FROM portfolio_projects pp JOIN portfolios p ON p.id = pp.portfolio_id JOIN students st ON st.id = p.student_id
     WHERE pp.id = ? AND p.student_id = ?`,
    projectId,
    s.id,
  );
  if (!pr) throw notFound("Проект не найден");
  return pr;
}

export const PATCH = route<{ id: string }>({ permission: "portfolio.manageOwn" }, async (req, { user, params, ip }) => {
  const pr = ownedProject(user.id, user.role, Number(params.id));
  const b = validate(patchSchema, await readJson(req));
  if (b.courseId) {
    const c = get<{ org_id: number }>("SELECT org_id FROM courses WHERE id = ?", b.courseId);
    if (!c || c.org_id !== pr.org_id) throw notFound("Курс не найден");
  }
  const status = b.status ?? pr.status;
  const visible = b.isVisible !== undefined ? b.isVisible : Boolean(pr.is_visible);
  run(
    `UPDATE portfolio_projects SET title = ?, description = ?, category = ?, github_url = ?, demo_url = ?, image_url = ?, technologies = ?, course_id = ?, status = ?, is_visible = ?, updated_at = ? WHERE id = ?`,
    b.title ?? pr.title,
    b.description !== undefined ? b.description : pr.description,
    b.category !== undefined ? b.category : pr.category,
    b.githubUrl !== undefined ? b.githubUrl || null : pr.github_url,
    b.demoUrl !== undefined ? b.demoUrl || null : pr.demo_url,
    b.imageUrl !== undefined ? b.imageUrl || null : pr.image_url,
    b.technologies !== undefined ? b.technologies : pr.technologies,
    b.courseId !== undefined ? b.courseId : pr.course_id,
    status,
    visible ? 1 : 0,
    new Date().toISOString(),
    pr.id,
  );
  const xp = syncProjectXp({
    orgId: pr.org_id,
    userId: user.id,
    projectId: pr.id,
    title: b.title ?? pr.title,
    reward: status === "PUBLISHED" && visible,
    actorId: user.id,
    actorName: user.name,
  });
  const newAchievements = evaluateAchievements(pr.student_id, pr.org_id);
  audit({ orgId: pr.org_id, actorId: user.id, actorName: user.name, action: "portfolio.project.update", entityType: "portfolio_project", entityId: pr.id, meta: { fields: Object.keys(b), ...xp }, ip });
  return { updated: true, ...xp, newAchievements };
});

export const DELETE = route<{ id: string }>({ permission: "portfolio.manageOwn" }, async (_req, { user, params, ip }) => {
  const pr = ownedProject(user.id, user.role, Number(params.id));
  // Deleting the project must not leave its XP behind: revoke with a compensating entry first.
  const xp = syncProjectXp({
    orgId: pr.org_id,
    userId: user.id,
    projectId: pr.id,
    title: pr.title,
    reward: false,
    actorId: user.id,
    actorName: user.name,
  });
  run("DELETE FROM portfolio_projects WHERE id = ?", pr.id);
  audit({ orgId: pr.org_id, actorId: user.id, actorName: user.name, action: "portfolio.project.delete", entityType: "portfolio_project", entityId: pr.id, meta: { title: pr.title, ...xp }, ip });
  return { deleted: true, ...xp };
});
