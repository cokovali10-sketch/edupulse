import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { get, run } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { studentOf, teacherOf, parentOf, childrenOfParent } from "@/lib/access";

export const GET = route({}, async (_req, { user }) => {
  const row = get<{ full_name: string; email: string; phone: string | null; avatar_color: string | null; created_at: string; last_login_at: string | null }>(
    "SELECT full_name, email, phone, avatar_color, created_at, last_login_at FROM users WHERE id = ?",
    user.id,
  );
  const extra: Record<string, unknown> = {};
  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    extra.studentId = s?.id ?? null;
    extra.grade = s ? get<{ grade: string | null }>("SELECT grade FROM students WHERE id = ?", s.id)?.grade ?? null : null;
    extra.groups = s
      ? get<{ names: string | null }>(
          "SELECT GROUP_CONCAT(g.name, ', ') AS names FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.student_id = ?",
          s.id,
        )?.names ?? null
      : null;
  } else if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    extra.teacherId = t?.id ?? null;
    extra.specialization = t ? get<{ specialization: string | null }>("SELECT specialization FROM teachers WHERE id = ?", t.id)?.specialization ?? null : null;
  } else if (user.role === "PARENT") {
    extra.parentId = parentOf(user.id)?.id ?? null;
    extra.children = childrenOfParent(user.id).map((c) => ({ id: c.id, fullName: c.full_name }));
  }
  return { fullName: row?.full_name ?? user.name, email: row?.email ?? user.email, phone: row?.phone ?? null, avatarColor: row?.avatar_color, createdAt: row?.created_at, lastLoginAt: row?.last_login_at, ...extra };
});

const schema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(8, "Новый пароль должен быть не короче 8 символов").max(200).optional(),
});

export const PATCH = route({}, async (req, { user, ip }) => {
  const body = validate(schema, await readJson(req));
  if (body.fullName !== undefined) run("UPDATE users SET full_name = ? WHERE id = ?", body.fullName, user.id);
  if (body.phone !== undefined) run("UPDATE users SET phone = ? WHERE id = ?", body.phone, user.id);
  if (body.newPassword) {
    const row = get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
    if (!row || !body.currentPassword || !verifyPassword(body.currentPassword, row.password_hash)) {
      throw badRequest("Текущий пароль указан неверно");
    }
    run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(body.newPassword), user.id);
  }
  audit({ orgId: user.orgId ?? 0, actorId: user.id, actorName: user.name, action: "profile.update", entityType: "user", entityId: user.id, meta: { passwordChanged: Boolean(body.newPassword) }, ip });
  return { updated: true };
});
