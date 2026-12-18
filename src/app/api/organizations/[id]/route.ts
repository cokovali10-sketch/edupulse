import { z } from "zod";
import { route, readJson, validate, notFound, forbidden, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  timezone: z.string().trim().max(60).optional(),
  isDemo: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "users.manage" }, async (req, { user, params, ip }) => {
  if (user.role !== "SUPER_ADMIN") throw forbidden("Только суперадминистратор изменяет центры");
  const id = Number(params.id);
  const org = get<{ id: number; name: string; timezone: string; is_demo: number }>("SELECT id, name, timezone, is_demo FROM organizations WHERE id = ?", id);
  if (!org) throw notFound("Центр не найден");
  const body = validate(schema, await readJson(req));
  if (body.timezone) {
    try {
      new Intl.DateTimeFormat("ru-RU", { timeZone: body.timezone }).format(new Date());
    } catch {
      throw badRequest("Неизвестный часовой пояс");
    }
  }
  run(
    "UPDATE organizations SET name = ?, timezone = ?, is_demo = ? WHERE id = ?",
    body.name ?? org.name,
    body.timezone ?? org.timezone,
    body.isDemo !== undefined ? (body.isDemo ? 1 : 0) : org.is_demo,
    id,
  );
  audit({ orgId: id, actorId: user.id, actorName: user.name, action: "organization.update", entityType: "organization", entityId: id, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});
