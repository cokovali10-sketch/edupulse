import { route, pageParams } from "@/lib/api";
import { all, get, parseJson } from "@/lib/db";

export const GET = route({ permission: "audit.view" }, async (req, { orgId }) => {
  const url = new URL(req.url);
  const { page, size, offset } = pageParams(url, 30);
  const action = (url.searchParams.get("action") || "").trim();
  const entity = (url.searchParams.get("entity") || "").trim();
  const where: string[] = ["org_id = ?"];
  const params: (string | number)[] = [orgId];
  if (action) {
    where.push("action LIKE ?");
    params.push(`${action}%`);
  }
  if (entity) {
    where.push("entity_type = ?");
    params.push(entity);
  }
  const w = where.join(" AND ");
  const total = get<{ c: number }>(`SELECT COUNT(*) AS c FROM audit_logs WHERE ${w}`, ...params)?.c ?? 0;
  const items = all<{ id: number; actor_id: number | null; actor_name: string | null; action: string; entity_type: string | null; entity_id: string | null; meta: string | null; ip: string | null; created_at: string }>(
    `SELECT id, actor_id, actor_name, action, entity_type, entity_id, meta, ip, created_at FROM audit_logs WHERE ${w} ORDER BY id DESC LIMIT ? OFFSET ?`,
    ...params,
    size,
    offset,
  ).map((r) => ({ ...r, meta: parseJson<Record<string, unknown>>(r.meta, {}) }));
  const actions = all<{ action: string }>("SELECT DISTINCT action FROM audit_logs WHERE org_id = ? ORDER BY action", orgId).map((r) => r.action);
  return { items, total, page, size, actions };
});
