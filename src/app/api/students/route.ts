import { z } from "zod";
import { route, readJson, validate, badRequest, pageParams } from "@/lib/api";
import { all, get, insert, run, tx } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { accessibleStudentIds, isAdmin } from "@/lib/access";
import { getLevels } from "@/lib/settings";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200),
  grade: z.string().trim().max(40).optional().nullable(),
  birthDate: z.string().trim().max(20).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  branchId: z.coerce.number().int().positive().optional().nullable(),
  groupIds: z.array(z.coerce.number().int().positive()).max(20).optional(),
  parentId: z.coerce.number().int().positive().optional().nullable(),
  relation: z.string().trim().max(40).optional(),
});

export const GET = route({ permission: "students.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const { page, size, offset } = pageParams(url, 20);
  const q = (url.searchParams.get("query") || "").trim().toLowerCase();
  const includeArchived = url.searchParams.get("archived") === "1";
  const groupFilter = Number(url.searchParams.get("groupId")) || null;
  const gradeFilter = (url.searchParams.get("grade") || "").trim();
  const branchFilter = Number(url.searchParams.get("branchId")) || null;
  const sort = url.searchParams.get("sort") || "name";
  const dir = url.searchParams.get("dir") === "desc" ? "DESC" : "ASC";

  const ids = accessibleStudentIds(user);
  if (ids.length === 0) return { items: [], total: 0, page, size };
  const ph = ids.map(() => "?").join(",");
  const where: string[] = [`s.id IN (${ph})`];
  const params: (string | number)[] = [...ids];
  if (!includeArchived) where.push("u.is_active = 1");
  if (q) {
    where.push("(lower(u.full_name) LIKE ? OR lower(u.email) LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (groupFilter) {
    where.push("s.id IN (SELECT student_id FROM group_members WHERE group_id = ?)");
    params.push(groupFilter);
  }
  if (gradeFilter) {
    where.push("s.grade = ?");
    params.push(gradeFilter);
  }
  if (branchFilter) {
    where.push("u.branch_id = ?");
    params.push(branchFilter);
  }
  const orderSql =
    sort === "xp"
      ? `xp ${dir}, u.full_name COLLATE NOCASE ASC`
      : sort === "created"
        ? `s.created_at ${dir}`
        : sort === "grade"
          ? `s.grade ${dir}, u.full_name COLLATE NOCASE ASC`
          : `u.full_name COLLATE NOCASE ${dir}`;
  const whereSql = where.join(" AND ");
  const total = get<{ c: number }>(`SELECT COUNT(*) AS c FROM students s JOIN users u ON u.id = s.user_id WHERE ${whereSql}`, ...params)?.c ?? 0;
  const rows = all<{
    id: number;
    user_id: number;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_color: string | null;
    is_active: number;
    grade: string | null;
    birth_date: string | null;
    created_at: string;
    branch: string | null;
    xp: number;
    groups: string | null;
  }>(
    `SELECT s.id, s.user_id, u.full_name, u.email, u.phone, u.avatar_color, u.is_active, s.grade, s.birth_date, s.created_at,
            b.name AS branch,
            COALESCE((SELECT SUM(x.amount) FROM xp_transactions x WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.compensates_id IS NULL), 0) AS xp,
            (SELECT GROUP_CONCAT(g.name, ', ') FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.student_id = s.id) AS groups
     FROM students s JOIN users u ON u.id = s.user_id LEFT JOIN branches b ON b.id = u.branch_id WHERE ${whereSql}
     ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
    ...params,
    size,
    offset,
  );
  const studentOrgId = orgId || get<{ org_id: number }>("SELECT org_id FROM students WHERE id = ?", ids[0])?.org_id || 0;
  const levels = getLevels(studentOrgId);
  const items = rows.map((r) => {
    let level = levels[0] ?? { level: 1, name: "Новичок", xp_required: 0 };
    for (const l of levels) if (Number(r.xp) >= l.xp_required) level = l;
    return { ...r, xp: Number(r.xp), level: level.level, levelName: level.name };
  });
  return { items, total, page, size };
});

export const POST = route({ permission: "students.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(createSchema, await readJson(req));
  if (!orgId) throw badRequest("Не выбран образовательный центр");
  const org = get<{ id: number }>("SELECT id FROM organizations WHERE id = ?", orgId);
  if (!org) throw badRequest("Организация не найдена");
  const exists = get<{ id: number }>("SELECT id FROM users WHERE email = ?", body.email);
  if (exists) throw badRequest("Пользователь с таким email уже существует");
  if (body.branchId && !get("SELECT 1 AS x FROM branches WHERE id = ? AND org_id = ?", body.branchId, orgId)) {
    throw badRequest("Филиал не найден в этом центре");
  }

  const created = tx(() => {
    const userId = insert(
      "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, phone, avatar_color) VALUES (?, ?, ?, ?, ?, 'STUDENT', ?, ?)",
      orgId,
      body.branchId ?? user.branchId ?? null,
      body.email,
      hashPassword(body.password),
      body.fullName,
      body.phone ?? null,
      ["#7867FF", "#36C8E8", "#35C98A", "#F5B942", "#A78BFA", "#F87171", "#22D3EE", "#FB923C"][Math.floor(Math.random() * 8)],
    );
    const studentId = insert(
      "INSERT INTO students (user_id, org_id, birth_date, grade, notes) VALUES (?, ?, ?, ?, ?)",
      userId,
      orgId,
      body.birthDate ?? null,
      body.grade ?? null,
      body.notes ?? null,
    );
    // Every student gets a private portfolio by default (privacy by default).
    const slug = `student-${studentId}-${Math.random().toString(36).slice(2, 8)}`;
    insert("INSERT INTO portfolios (student_id, slug, is_public) VALUES (?, ?, 0)", studentId, slug);

    if (body.parentId) {
      const parent = get<{ id: number; org_id: number }>("SELECT id, org_id FROM parents WHERE id = ?", body.parentId);
      if (!parent || parent.org_id !== orgId) throw badRequest("Родитель не найден в этом центре");
      run("INSERT OR IGNORE INTO parent_student_relations (parent_id, student_id, relation) VALUES (?, ?, ?)", parent.id, studentId, body.relation || "parent");
    }
    if (body.groupIds?.length) {
      for (const gid of body.groupIds) {
        const g = get<{ id: number; org_id: number; capacity: number; c: number }>(
          "SELECT g.id, g.org_id, g.capacity, (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS c FROM groups g WHERE g.id = ?",
          gid,
        );
        if (!g || g.org_id !== orgId) throw badRequest(`Группа #${gid} не найдена`);
        if (g.c >= g.capacity) throw badRequest(`В группе #${gid} нет свободных мест`);
        run("INSERT OR IGNORE INTO group_members (group_id, student_id) VALUES (?, ?)", gid, studentId);
      }
    }
    return { studentId, userId };
  });

  audit({ orgId, actorId: user.id, actorName: user.name, action: "student.create", entityType: "student", entityId: created.studentId, meta: { email: body.email }, ip });
  return { id: created.studentId, userId: created.userId };
});
