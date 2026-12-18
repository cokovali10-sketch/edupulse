import { all, get } from "./db";
import { awardXp, revokeXp } from "./gamification";
import { getOrgSettings } from "./settings";

export interface PublicProject {
  id: number;
  title: string;
  description: string | null;
  category: string | null;
  github_url: string | null;
  demo_url: string | null;
  image_url: string | null;
  technologies: string | null;
  course: string | null;
  course_color: string | null;
  created_at: string;
}

export interface PublicPortfolio {
  slug: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  level: number;
  levelName: string;
  xp: number;
  skills: string[];
  projects: PublicProject[];
  achievements: { name: string; description: string; icon: string; rarity: string }[];
}

/** "Иван Петров" → "Иван П." — public pages never expose the full surname of a minor. */
export function publicDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/**
 * Keeps the XP ledger in sync with a portfolio project's state.
 * A project earns XP only once it is PUBLISHED and visible; unpublishing or deleting it
 * revokes the award with a compensating ledger entry (history is never deleted).
 * Idempotent: the ledger key is the project id, so repeated saves award nothing extra.
 */
export function syncProjectXp(params: {
  orgId: number;
  userId: number;
  projectId: number;
  title: string;
  reward: boolean;
  actorId: number | null;
  actorName: string | null;
}): { xpAwarded: number; xpRevoked: boolean } {
  const sourceId = String(params.projectId);
  const active = get<{ id: number }>(
    `SELECT id FROM xp_transactions
     WHERE user_id = ? AND source_type = 'project' AND (source_id = ? OR source_id LIKE ?)
       AND revoked_at IS NULL AND compensates_id IS NULL
     ORDER BY id DESC LIMIT 1`,
    params.userId,
    sourceId,
    `${sourceId}#%`,
  );
  if (params.reward) {
    if (active) return { xpAwarded: 0, xpRevoked: false };
    const reward = Math.max(0, Math.trunc(getOrgSettings(params.orgId).gamification.projectXp));
    if (reward === 0) return { xpAwarded: 0, xpRevoked: false };
    const res = awardXp({
      orgId: params.orgId,
      userId: params.userId,
      amount: reward,
      reason: `Проект в портфолио: «${params.title}»`,
      sourceType: "project",
      sourceId,
      createdBy: params.actorId,
    });
    return { xpAwarded: res.awarded ? reward : 0, xpRevoked: false };
  }
  if (active) {
    revokeXp(active.id, params.actorId, params.actorName);
    return { xpAwarded: 0, xpRevoked: true };
  }
  return { xpAwarded: 0, xpRevoked: false };
}

/** Returns ONLY publicly visible data: portfolio must be approved (is_public = 1), projects PUBLISHED + visible. */
export function getPublicPortfolio(slug: string): PublicPortfolio | null {
  const p = get<{
    id: number;
    slug: string;
    headline: string | null;
    bio: string | null;
    is_public: number;
    full_name: string;
    user_id: number;
    org_id: number;
  }>(
    `SELECT p.id, p.slug, p.headline, p.bio, p.is_public, u.full_name, u.id AS user_id, s.org_id
     FROM portfolios p JOIN students s ON s.id = p.student_id JOIN users u ON u.id = s.user_id
     WHERE p.slug = ? AND p.is_public = 1 AND u.is_active = 1`,
    slug,
  );
  if (!p) return null;
  const projects = all<PublicProject>(
    `SELECT pp.id, pp.title, pp.description, pp.category, pp.github_url, pp.demo_url, pp.image_url, pp.technologies,
            c.title AS course, c.color AS course_color, pp.created_at
     FROM portfolio_projects pp LEFT JOIN courses c ON c.id = pp.course_id
     WHERE pp.portfolio_id = ? AND pp.status = 'PUBLISHED' AND pp.is_visible = 1 ORDER BY pp.created_at DESC`,
    p.id,
  );
  const levels = all<{ level: number; name: string; xp_required: number }>("SELECT level, name, xp_required FROM levels WHERE org_id = ? ORDER BY level", p.org_id);
  const xp = Number(
    get<{ b: number }>("SELECT COALESCE(SUM(amount), 0) AS b FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL", p.user_id)?.b ?? 0,
  );
  let lv = levels[0] ?? { level: 1, name: "Новичок", xp_required: 0 };
  for (const l of levels) if (xp >= l.xp_required) lv = l;
  const achievements = all<{ name: string; description: string; icon: string; rarity: string }>(
    `SELECT a.name, a.description, a.icon, a.rarity FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id
     JOIN students s ON s.id = sa.student_id WHERE s.user_id = ? ORDER BY sa.awarded_at DESC LIMIT 8`,
    p.user_id,
  );
  const skills = new Set<string>();
  for (const pr of projects) {
    for (const t of (pr.technologies || "").split(",")) {
      if (t.trim()) skills.add(t.trim());
    }
  }
  return {
    slug: p.slug,
    displayName: publicDisplayName(p.full_name),
    headline: p.headline,
    bio: p.bio,
    level: lv.level,
    levelName: lv.name,
    xp,
    skills: [...skills].slice(0, 12),
    projects,
    achievements,
  };
}
