import { route, pageParams } from "@/lib/api";
import { all, get } from "@/lib/db";
import { accessibleStudentIds, assertStudentAccess, isAdmin } from "@/lib/access";

/** GET /api/xp/ledger?studentId=&sourceType=&page=&size= — immutable XP ledger with compensating entries. */
export const GET = route({ permission: "xp.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const { page, size, offset } = pageParams(url, 20);
  let studentId = Number(url.searchParams.get("studentId")) || null;
  const sourceType = (url.searchParams.get("sourceType") || "").trim();
  const sourceClause = sourceType ? " AND x.source_type = ?" : "";
  const sourceParams = sourceType ? [sourceType] : [];

  if (!studentId && user.role === "STUDENT") {
    studentId = accessibleStudentIds(user)[0] ?? null;
    if (!studentId) return { items: [], total: 0, page, size, balance: 0 };
  }

  if (studentId) {
    const s = assertStudentAccess(user, studentId);
    const total =
      get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM xp_transactions x WHERE x.user_id = ?${sourceClause}`,
        s.user_id,
        ...sourceParams,
      )?.c ?? 0;
    const items = all<{
      id: number;
      amount: number;
      reason: string;
      source_type: string;
      source_id: string;
      created_at: string;
      revoked_at: string | null;
      compensates_id: number | null;
      created_by_name: string | null;
    }>(
      `SELECT x.id, x.amount, x.reason, x.source_type, x.source_id, x.created_at, x.revoked_at, x.compensates_id, u.full_name AS created_by_name
       FROM xp_transactions x LEFT JOIN users u ON u.id = x.created_by WHERE x.user_id = ?${sourceClause} ORDER BY x.id DESC LIMIT ? OFFSET ?`,
      s.user_id,
      ...sourceParams,
      size,
      offset,
    );
    const balance =
      get<{ b: number }>(
        "SELECT COALESCE(SUM(amount), 0) AS b FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL",
        s.user_id,
      )?.b ?? 0;
    return { items, total, page, size, balance: Number(balance), studentId, studentName: s.full_name ?? null };
  }

  // Parent (multiple children) or Teacher (students of own groups): scope to accessibleStudentIds
  if (!isAdmin(user)) {
    const ids = accessibleStudentIds(user);
    if (ids.length === 0) return { items: [], total: 0, page, size };
    const ph = ids.map(() => "?").join(",");
    const userIds = all<{ user_id: number }>(`SELECT user_id FROM students WHERE id IN (${ph})`, ...ids).map((r) => r.user_id);
    if (userIds.length === 0) return { items: [], total: 0, page, size };
    const uph = userIds.map(() => "?").join(",");
    const total =
      get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM xp_transactions x WHERE x.user_id IN (${uph})${sourceClause}`,
        ...userIds,
        ...sourceParams,
      )?.c ?? 0;
    const items = all<{
      id: number;
      amount: number;
      reason: string;
      source_type: string;
      source_id: string;
      created_at: string;
      revoked_at: string | null;
      compensates_id: number | null;
      user_id: number;
      student_name: string;
      student_id: number | null;
      created_by_name: string | null;
    }>(
      `SELECT x.id, x.amount, x.reason, x.source_type, x.source_id, x.created_at, x.revoked_at, x.compensates_id, x.user_id,
              u.full_name AS student_name, s.id AS student_id, cb.full_name AS created_by_name
       FROM xp_transactions x JOIN users u ON u.id = x.user_id LEFT JOIN students s ON s.user_id = x.user_id
       LEFT JOIN users cb ON cb.id = x.created_by
       WHERE x.user_id IN (${uph})${sourceClause} ORDER BY x.id DESC LIMIT ? OFFSET ?`,
      ...userIds,
      ...sourceParams,
      size,
      offset,
    );
    return { items, total, page, size };
  }

  const total =
    get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM xp_transactions x WHERE x.org_id = ?${sourceClause}`,
      orgId,
      ...sourceParams,
    )?.c ?? 0;
  const items = all<{
    id: number;
    amount: number;
    reason: string;
    source_type: string;
    source_id: string;
    created_at: string;
    revoked_at: string | null;
    compensates_id: number | null;
    user_id: number;
    student_name: string;
    student_id: number | null;
    created_by_name: string | null;
  }>(
    `SELECT x.id, x.amount, x.reason, x.source_type, x.source_id, x.created_at, x.revoked_at, x.compensates_id, x.user_id,
            u.full_name AS student_name, s.id AS student_id, cb.full_name AS created_by_name
     FROM xp_transactions x JOIN users u ON u.id = x.user_id LEFT JOIN students s ON s.user_id = x.user_id
     LEFT JOIN users cb ON cb.id = x.created_by
     WHERE x.org_id = ?${sourceClause} ORDER BY x.id DESC LIMIT ? OFFSET ?`,
    orgId,
    ...sourceParams,
    size,
    offset,
  );
  return { items, total, page, size };
});
