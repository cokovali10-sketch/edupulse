import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, insert } from "@/lib/db";
import { audit } from "@/lib/audit";

export const GET = route({ permission: "dashboard.view" }, async (_req, { orgId }) => {
  const items = all<{ id: number; name: string; address: string | null; timezone: string | null; is_active: number; groups: number; students: number }>(
    `SELECT b.id, b.name, b.address, b.timezone, b.is_active,
            (SELECT COUNT(*) FROM groups g WHERE g.branch_id = b.id AND g.is_active = 1) AS groups,
            (SELECT COUNT(*) FROM students s JOIN users u ON u.id = s.user_id WHERE u.branch_id = b.id AND u.is_active = 1) AS students
     FROM branches b WHERE b.org_id = ? ORDER BY b.name`,
    orgId,
  );
  return { items };
});

export const POST = route({ permission: "settings.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(
    z.object({ name: z.string().trim().min(2).max(120), address: z.string().trim().max(300).optional().nullable(), timezone: z.string().trim().max(60).optional().nullable() }),
    await readJson(req),
  );
  const count = get<{ c: number }>("SELECT COUNT(*) AS c FROM branches WHERE org_id = ?", orgId)?.c ?? 0;
  if (count >= 50) throw badRequest("Достигнут лимит филиалов");
  const id = insert("INSERT INTO branches (org_id, name, address, timezone) VALUES (?, ?, ?, ?)", orgId, body.name, body.address ?? null, body.timezone ?? null);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "branch.create", entityType: "branch", entityId: id, meta: { name: body.name }, ip });
  return { id };
});
