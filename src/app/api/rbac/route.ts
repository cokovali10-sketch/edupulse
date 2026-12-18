import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden } from "@/lib/api";
import { run, tx } from "@/lib/db";
import { ALL_PERMISSION_CODES, ROLES, invalidateRbacCache, rolePermissions, type Role } from "@/lib/rbac";
import { audit } from "@/lib/audit";

const editableRoles: Role[] = ["ADMIN", "TEACHER", "STUDENT", "PARENT"];
/** Permissions an administrator must always keep so the centre can never lock itself out. */
const ADMIN_REQUIRED = ["users.manage", "settings.manage", "rbac.manage" as const].filter((p) => ALL_PERMISSION_CODES.includes(p));

const schema = z.object({
  role: z.enum(["ADMIN", "TEACHER", "STUDENT", "PARENT"]),
  permissions: z.array(z.string()).max(100),
});

export const PUT = route({ permission: "users.manage", limit: 30 }, async (req, { user, orgId, ip }) => {
  // The permission matrix is global (shared by every centre), so only the platform owner may change it.
  if (user.role !== "SUPER_ADMIN") throw forbidden("Глобальную матрицу ролей изменяет только суперадминистратор платформы");
  const body = validate(schema, await readJson(req));
  const role = body.role as Role;
  if (!editableRoles.includes(role)) throw badRequest("Роль нельзя изменить");
  let perms = [...new Set(body.permissions)];
  const unknown = perms.filter((p) => !ALL_PERMISSION_CODES.includes(p));
  if (unknown.length) throw badRequest(`Неизвестные права: ${unknown.join(", ")}`);
  if (role === "ADMIN") {
    for (const reqPerm of ADMIN_REQUIRED) if (!perms.includes(reqPerm)) perms.push(reqPerm);
  }
  tx(() => {
    const roleRow = run("INSERT INTO roles (name, label) VALUES (?, ?) ON CONFLICT(name) DO NOTHING", role, role).lastInsertRowid;
    run("DELETE FROM role_permissions WHERE role_id = (SELECT id FROM roles WHERE name = ?)", role);
    void roleRow;
    for (const code of perms) {
      run(
        "INSERT OR IGNORE INTO role_permissions (role_id, permission_id) SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = ? AND p.code = ?",
        role,
        code,
      );
    }
  });
  invalidateRbacCache();
  audit({ orgId, actorId: user.id, actorName: user.name, action: "rbac.update", entityType: "role", entityId: role, meta: { permissions: perms }, ip });
  return { role, permissions: [...rolePermissions(role)] };
});

export const GET = route({ permission: "users.manage" }, async (_req, { user }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const matrix: Record<string, string[]> = {};
  for (const r of ROLES) matrix[r] = [...rolePermissions(r)];
  return { roles: ROLES, matrix, permissions: ALL_PERMISSION_CODES };
});
