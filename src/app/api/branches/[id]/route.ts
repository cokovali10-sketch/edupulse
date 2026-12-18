import { z } from "zod";
import { route, readJson, validate, notFound, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  address: z.string().trim().max(300).nullable().optional(),
  timezone: z.string().trim().max(60).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "settings.manage" }, async (req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const b = get<{ id: number; name: string; address: string | null; timezone: string | null; is_active: number }>(
    "SELECT id, name, address, timezone, is_active FROM branches WHERE id = ? AND org_id = ?",
    id,
    orgId,
  );
  if (!b) throw notFound("Филиал не найден");
  const body = validate(schema, await readJson(req));
  if (body.isActive === false) {
    const activeGroups = get<{ c: number }>("SELECT COUNT(*) AS c FROM groups WHERE branch_id = ? AND is_active = 1", id)?.c ?? 0;
    if (activeGroups > 0) throw badRequest("Нельзя отключить филиал, в котором есть активные группы");
  }
  run(
    "UPDATE branches SET name = ?, address = ?, timezone = ?, is_active = ? WHERE id = ?",
    body.name ?? b.name,
    body.address !== undefined ? body.address : b.address,
    body.timezone !== undefined ? body.timezone : b.timezone,
    body.isActive !== undefined ? (body.isActive ? 1 : 0) : b.is_active,
    id,
  );
  audit({ orgId, actorId: user.id, actorName: user.name, action: "branch.update", entityType: "branch", entityId: id, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});

export const DELETE = route<{ id: string }>({ permission: "settings.manage" }, async (_req, { user, params, orgId, ip }) => {
  const id = Number(params.id);
  const b = get<{ id: number; name: string }>("SELECT id, name FROM branches WHERE id = ? AND org_id = ?", id, orgId);
  if (!b) throw notFound("Филиал не найден");
  const refs =
    (get<{ c: number }>("SELECT COUNT(*) AS c FROM groups WHERE branch_id = ?", id)?.c ?? 0) +
    (get<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE branch_id = ?", id)?.c ?? 0);
  if (refs > 0) throw badRequest("Филиал используется группами или пользователями — отключите его вместо удаления");
  run("DELETE FROM branches WHERE id = ?", id);
  audit({ orgId, actorId: user.id, actorName: user.name, action: "branch.delete", entityType: "branch", entityId: id, meta: { name: b.name }, ip });
  return { deleted: true };
});
