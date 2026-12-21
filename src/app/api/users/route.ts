import { z } from "zod";
import { route, readJson, validate, badRequest, forbidden, pageParams } from "@/lib/api";
import { all, get, insert, tx } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

const COLORS = ["#7867FF", "#36C8E8", "#35C98A", "#F5B942", "#A78BFA", "#F472B6", "#FB923C"];

export const GET = route({ permission: "users.manage" }, async (req, { user, orgId }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const url = new URL(req.url);
  const { page, size, offset } = pageParams(url, 25);
  const q = (url.searchParams.get("query") || "").trim().toLowerCase();
  const role = (url.searchParams.get("role") || "").trim();
  const where: string[] = ["u.org_id = ?"];
  const params: (string | number)[] = [orgId];
  if (q) {
    where.push("(lower(u.full_name) LIKE ? OR lower(u.email) LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (role && ["SUPER_ADMIN", "ADMIN", "TEACHER", "STUDENT", "PARENT"].includes(role)) {
    where.push("u.role = ?");
    params.push(role);
  }
  const w = where.join(" AND ");
  const total = get<{ c: number }>(`SELECT COUNT(*) AS c FROM users u WHERE ${w}`, ...params)?.c ?? 0;
  const items = all<{ id: number; full_name: string; email: string; role: string; phone: string | null; avatar_color: string | null; is_active: number; last_login_at: string | null; created_at: string; branch: string | null; branch_id: number | null; specialization: string | null; profile_id: number | null }>(
    `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.avatar_color, u.is_active, u.last_login_at, u.created_at, b.name AS branch, u.branch_id,
            (SELECT specialization FROM teachers WHERE user_id = u.id) AS specialization,
            COALESCE((SELECT id FROM students WHERE user_id = u.id), (SELECT id FROM teachers WHERE user_id = u.id), (SELECT id FROM parents WHERE user_id = u.id)) AS profile_id
     FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE ${w}
     ORDER BY u.role, u.full_name COLLATE NOCASE LIMIT ? OFFSET ?`,
    ...params,
    size,
    offset,
  );
  return { items, total, page, size };
});

const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200),
  role: z.enum(["ADMIN", "TEACHER", "STUDENT", "PARENT"]),
  phone: z.string().trim().max(40).optional().nullable(),
  branchId: z.coerce.number().int().positive().optional().nullable(),
  grade: z.string().trim().max(40).optional().nullable(),
  specialization: z.string().trim().max(200).optional().nullable(),
  telegramId: z.string().trim().max(60).optional().nullable(),
});

export const POST = route({ permission: "users.manage" }, async (req, { user, orgId, ip }) => {
  if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") throw forbidden();
  const body = validate(createSchema, await readJson(req));
  if (body.role === "ADMIN" && user.role !== "SUPER_ADMIN") throw forbidden("Создавать администраторов может только суперадминистратор");
  if (get("SELECT 1 AS x FROM users WHERE email = ?", body.email)) throw badRequest("Пользователь с таким email уже существует");
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, orgId)) throw badRequest("Филиал не найден");
  const created = tx(() => {
    const userId = insert(
      "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, phone, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      orgId,
      body.branchId ?? null,
      body.email,
      hashPassword(body.password),
      body.fullName,
      body.role,
      body.phone ?? null,
      COLORS[Math.floor(Math.random() * COLORS.length)],
    );
    let profileId: number | null = null;
    if (body.role === "TEACHER") {
      profileId = insert("INSERT INTO teachers (user_id, org_id, specialization) VALUES (?, ?, ?)", userId, orgId, body.specialization ?? null);
    } else if (body.role === "STUDENT") {
      profileId = insert("INSERT INTO students (user_id, org_id, grade) VALUES (?, ?, ?)", userId, orgId, body.grade ?? null);
      insert("INSERT INTO portfolios (student_id, slug, is_public) VALUES (?, ?, 0)", profileId, `student-${profileId}-${Math.random().toString(36).slice(2, 8)}`);
    } else if (body.role === "PARENT") {
      profileId = insert("INSERT INTO parents (user_id, org_id) VALUES (?, ?)", userId, orgId);
    }
    return { userId, profileId };
  });
  audit({ orgId, actorId: user.id, actorName: user.name, action: "user.create", entityType: "user", entityId: created.userId, meta: { role: body.role, email: body.email }, ip });
  return { id: created.userId, profileId: created.profileId };
});
