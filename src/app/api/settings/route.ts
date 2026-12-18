import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, run } from "@/lib/db";
import { getOrgSettings, saveOrgSettings, getLevels } from "@/lib/settings";
import { ROLES, PERMISSIONS, ROLE_LABELS, rolePermissions, type Role } from "@/lib/rbac";
import { isAdmin } from "@/lib/access";
import { audit } from "@/lib/audit";

export const GET = route({ permission: "dashboard.view" }, async (_req, { user, orgId }) => {
  const org = get<{ id: number; name: string; slug: string; timezone: string; is_demo: number; created_at: string }>(
    "SELECT id, name, slug, timezone, is_demo, created_at FROM organizations WHERE id = ?",
    orgId,
  );
  if (!org) throw badRequest("Организация не найдена");
  const settings = getOrgSettings(orgId);
  const branches = all<{ id: number; name: string; address: string | null; timezone: string | null; is_active: number }>(
    "SELECT id, name, address, timezone, is_active FROM branches WHERE org_id = ? ORDER BY name",
    orgId,
  );
  const admin = isAdmin(user);
  const rbac: Record<string, string[]> = {};
  for (const r of ROLES) rbac[r] = [...rolePermissions(r)];
  return {
    org,
    settings,
    levels: getLevels(orgId),
    branches,
    canManage: admin,
    rbac: admin && user.role === "ADMIN" ? rbac : admin ? rbac : undefined,
    permissions: admin ? PERMISSIONS : undefined,
    roleLabels: admin ? ROLE_LABELS : undefined,
    roles: admin ? ROLES : undefined,
    stats: admin
      ? {
          users: get<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE org_id = ? AND is_active = 1", orgId)?.c ?? 0,
          branches: branches.filter((b) => b.is_active).length,
        }
      : undefined,
  };
});

const bool = z.boolean();
const num = z.number().int();
const settingsSchema = z
  .object({
    center: z.object({ rules: z.string().max(20000), about: z.string().max(5000) }).partial().optional(),
    gamification: z
      .object({
        leaderboardEnabled: bool,
        publicLeaderboard: bool,
        leaderboardSize: num.min(3).max(100),
        attendanceXp: z
          .object({ PRESENT: num.min(0).max(100), LATE: num.min(0).max(100), ABSENT: num.min(0).max(100), EXCUSED: num.min(0).max(100) })
          .partial()
          .optional(),
        assignmentXp: num.min(0).max(500),
        moduleXp: num.min(0).max(500),
        projectXp: num.min(0).max(500),
        levelFormula: z.object({ base: num.min(0), step: num.min(1).max(10000), growth: z.number().min(1).max(3) }).partial().optional(),
      })
      .partial()
      .optional(),
    notifications: z
      .object({
        absenceAlerts: bool,
        achievementAlerts: bool,
        scheduleChanges: bool,
        assignmentAlerts: bool,
        frequency: z.enum(["instant", "daily", "weekly"]),
      })
      .partial()
      .optional(),
    telegram: z
      .object({ enabled: bool, notifyAbsences: bool, notifyAchievements: bool, notifySchedule: bool, notifyAssignments: bool })
      .partial()
      .optional(),
    ai: z.object({ enabled: bool, note: z.string().max(500) }).partial().optional(),
  })
  .strict();

export const PATCH = route({ permission: "settings.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(settingsSchema, await readJson(req));
  const orgPatch = (body as { org?: { name?: string; timezone?: string } }).org;
  void orgPatch;
  const saved = saveOrgSettings(orgId, body);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "settings.update", entityType: "organization", entityId: orgId, meta: { sections: Object.keys(body) }, ip });
  return { settings: saved };
});

/** Updates the centre's display name, timezone and slug (SUPER_ADMIN/ADMIN). */
export const PUT = route({ permission: "settings.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(
    z.object({ name: z.string().trim().min(2).max(160).optional(), timezone: z.string().trim().min(1).max(60).optional() }),
    await readJson(req),
  );
  const org = get<{ name: string; timezone: string }>("SELECT name, timezone FROM organizations WHERE id = ?", orgId);
  if (!org) throw badRequest("Организация не найдена");
  if (body.timezone) {
    try {
      new Intl.DateTimeFormat("ru-RU", { timeZone: body.timezone }).format(new Date());
    } catch {
      throw badRequest("Неизвестный часовой пояс");
    }
  }
  run("UPDATE organizations SET name = ?, timezone = ? WHERE id = ?", body.name ?? org.name, body.timezone ?? org.timezone, orgId);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "organization.update", entityType: "organization", entityId: orgId, meta: { name: body.name, timezone: body.timezone }, ip });
  return { updated: true };
});
