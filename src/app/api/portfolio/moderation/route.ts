import { route } from "@/lib/api";
import { all } from "@/lib/db";

/** GET /api/portfolio/moderation — portfolios awaiting moderation (is_public = 2) and recently published ones. */
export const GET = route({ permission: "portfolio.moderate" }, async (_req, { orgId }) => {
  const items = all<{
    id: number;
    student_id: number;
    slug: string;
    headline: string | null;
    bio: string | null;
    is_public: number;
    updated_at: string;
    student_name: string;
    grade: string | null;
    projects: number;
    published_projects: number;
    groups: string | null;
  }>(
    `SELECT p.id, p.student_id, p.slug, p.headline, p.bio, p.is_public, p.updated_at, u.full_name AS student_name, s.grade,
            (SELECT COUNT(*) FROM portfolio_projects pp WHERE pp.portfolio_id = p.id) AS projects,
            (SELECT COUNT(*) FROM portfolio_projects pp WHERE pp.portfolio_id = p.id AND pp.status = 'PUBLISHED' AND pp.is_visible = 1) AS published_projects,
            (SELECT GROUP_CONCAT(g.name, ', ') FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.student_id = s.id) AS groups
     FROM portfolios p JOIN students s ON s.id = p.student_id JOIN users u ON u.id = s.user_id
     WHERE s.org_id = ? AND p.is_public IN (1, 2) ORDER BY (p.is_public = 2) DESC, p.updated_at DESC LIMIT 100`,
    orgId,
  );
  return { items };
});
