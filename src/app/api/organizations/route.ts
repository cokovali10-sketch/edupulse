import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { all, get, insert, run, tx } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { DEFAULT_LEVELS } from "@/lib/settings";
import { audit } from "@/lib/audit";

export const GET = route({ permission: "users.manage" }, async (_req, { user }) => {
  if (user.role !== "SUPER_ADMIN") throw forbidden("Только суперадминистратор управляет центрами");
  const items = all<{ id: number; name: string; slug: string; timezone: string; is_demo: number; created_at: string; users: number; students: number; groups: number }>(
    `SELECT o.id, o.name, o.slug, o.timezone, o.is_demo, o.created_at,
            (SELECT COUNT(*) FROM users u WHERE u.org_id = o.id AND u.is_active = 1) AS users,
            (SELECT COUNT(*) FROM students s WHERE s.org_id = o.id) AS students,
            (SELECT COUNT(*) FROM groups g WHERE g.org_id = o.id AND g.is_active = 1) AS groups
     FROM organizations o ORDER BY o.id`,
  );
  return { items };
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,50}$/, "Slug: латиница, цифры и дефис").optional(),
  timezone: z.string().trim().max(60).optional(),
  adminName: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().toLowerCase().email().max(200),
  adminPassword: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200),
});

export const POST = route({ permission: "users.manage" }, async (req, { user, ip }) => {
  if (user.role !== "SUPER_ADMIN") throw forbidden("Только суперадминистратор создаёт центры");
  const body = validate(createSchema, await readJson(req));
  const tz = body.timezone || "UTC";
  try {
    new Intl.DateTimeFormat("ru-RU", { timeZone: tz }).format(new Date());
  } catch {
    throw badRequest("Неизвестный часовой пояс");
  }
  const slug = body.slug || body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || `center-${Date.now()}`;
  if (get("SELECT 1 AS x FROM organizations WHERE slug = ?", slug)) throw badRequest("Центр с таким slug уже существует");
  if (get("SELECT 1 AS x FROM users WHERE email = ?", body.adminEmail)) throw badRequest("Пользователь с таким email уже существует");
  const created = tx(() => {
    const orgId = insert("INSERT INTO organizations (name, slug, timezone) VALUES (?, ?, ?)", body.name, slug, tz);
    for (const l of DEFAULT_LEVELS) run("INSERT INTO levels (org_id, level, name, xp_required) VALUES (?, ?, ?, ?)", orgId, l.level, l.name, l.xp_required);
    const userId = insert(
      "INSERT INTO users (org_id, email, password_hash, full_name, role, avatar_color) VALUES (?, ?, ?, ?, 'ADMIN', '#7867FF')",
      orgId,
      body.adminEmail,
      hashPassword(body.adminPassword),
      body.adminName,
    );
    return { orgId, userId };
  });
  audit({ orgId: created.orgId, actorId: user.id, actorName: user.name, action: "organization.create", entityType: "organization", entityId: created.orgId, meta: { name: body.name, slug, adminEmail: body.adminEmail }, ip });
  return { id: created.orgId, adminUserId: created.userId };
});
