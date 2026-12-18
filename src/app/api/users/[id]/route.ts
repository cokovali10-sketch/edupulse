import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden, notFound } from "@/lib/api";
import { get, insert, run } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const GET = route<{ id: string }>({ permission: "users.manage" }, async (_req, { user, params, orgId }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const id = Number(params.id);
  const row = get<{ id: number; full_name: string; email: string; role: string; phone: string | null; is_active: number; branch_id: number | null; last_login_at: string | null; created_at: string; org_id: number }>(
    "SELECT id, full_name, email, role, phone, is_active, branch_id, last_login_at, created_at, org_id FROM users WHERE id = ?",
    id,
  );
  if (!row || (user.role === "ADMIN" && row.org_id !== orgId)) throw notFound("Пользователь не найден");
  return row;
});

const patchSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  branchId: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
  role: z.enum(["ADMIN", "TEACHER"]).optional(),
  newPassword: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200).optional(),
  specialization: z.string().trim().max(200).nullable().optional(),
});

export const PATCH = route<{ id: string }>({ permission: "users.manage" }, async (req, { user, params, orgId, ip }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const id = Number(params.id);
  const target = get<{ id: number; org_id: number; role: string; email: string; full_name: string }>(
    "SELECT id, org_id, role, email, full_name FROM users WHERE id = ?",
    id,
  );
  if (!target || (user.role === "ADMIN" && target.org_id !== orgId)) throw notFound("Пользователь не найден");
  if (user.role !== "SUPER_ADMIN" && target.role !== "TEACHER" && target.role !== "STUDENT" && target.role !== "PARENT") {
    throw forbidden("Администратор может редактировать только преподавателей, учеников и родителей");
  }
  const body = validate(patchSchema, await readJson(req));
  if (body.email && body.email !== target.email && get("SELECT 1 AS x FROM users WHERE email = ? AND id != ?", body.email, id)) {
    throw badRequest("Этот email уже используется другим пользователем");
  }
  if (body.isActive === false && id === user.id) throw badRequest("Нельзя деактивировать самого себя");
  if (body.role && user.role !== "SUPER_ADMIN") throw forbidden("Менять роль может только суперадминистратор");
  if (body.role && target.role !== "ADMIN" && target.role !== "TEACHER") throw badRequest("Эту роль нельзя изменить — пользователь связан с профилем ученика или родителя");
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, target.org_id)) throw badRequest("Филиал не найден");

  if (body.fullName !== undefined) run("UPDATE users SET full_name = ? WHERE id = ?", body.fullName, id);
  if (body.email !== undefined) run("UPDATE users SET email = ? WHERE id = ?", body.email, id);
  if (body.phone !== undefined) run("UPDATE users SET phone = ? WHERE id = ?", body.phone, id);
  if (body.branchId !== undefined) run("UPDATE users SET branch_id = ? WHERE id = ?", body.branchId, id);
  if (body.isActive !== undefined) run("UPDATE users SET is_active = ? WHERE id = ?", body.isActive ? 1 : 0, id);
  if (body.newPassword !== undefined) run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(body.newPassword), id);
  if (body.role && body.role !== target.role) {
    run("UPDATE users SET role = ? WHERE id = ?", body.role, id);
    if (body.role === "TEACHER" && !get("SELECT 1 AS x FROM teachers WHERE user_id = ?", id)) {
      insert("INSERT INTO teachers (user_id, org_id, specialization) VALUES (?, ?, ?)", id, target.org_id, body.specialization ?? null);
    }
  }
  if (body.specialization !== undefined && target.role === "TEACHER") run("UPDATE teachers SET specialization = ? WHERE user_id = ?", body.specialization, id);
  audit({ orgId: target.org_id, actorId: user.id, actorName: user.name, action: body.newPassword ? "user.password_reset" : "user.update", entityType: "user", entityId: id, meta: { fields: Object.keys(body) }, ip });
  return { updated: true };
});

/** Users are never hard-deleted (history, audit and XP ledger must remain intact): deactivates the account. */
export const DELETE = route<{ id: string }>({ permission: "users.manage" }, async (_req, { user, params, orgId, ip }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const id = Number(params.id);
  const target = get<{ id: number; org_id: number; role: string }>("SELECT id, org_id, role FROM users WHERE id = ?", id);
  if (!target || (user.role === "ADMIN" && target.org_id !== orgId)) throw notFound("Пользователь не найден");
  if (id === user.id) throw badRequest("Нельзя деактивировать самого себя");
  if (target.role === "SUPER_ADMIN") throw forbidden("Суперадминистратора нельзя деактивировать");
  if (user.role !== "SUPER_ADMIN" && target.role === "ADMIN") throw forbidden("Деактивировать администратора может только суперадминистратор");
  run("UPDATE users SET is_active = 0 WHERE id = ?", id);
  audit({ orgId: target.org_id, actorId: user.id, actorName: user.name, action: "user.deactivate", entityType: "user", entityId: id, ip });
  return { deactivated: true };
});
