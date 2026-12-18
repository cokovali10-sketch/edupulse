import { route, pageParams, forbidden } from "@/lib/api";
import { all, get } from "@/lib/db";
import { accessibleStudentIds, assertStudentAccess, isAdmin } from "@/lib/access";

/** GET /api/xp/ledger?studentId=&page=&size= — immutable XP ledger with compensating entries. */
export const GET = route({ permission: "xp.view" }, async (req, { user, orgId }) => {
  const url = new URL(req.url);
  const { page, size, offset } = pageParams(url, 20);
  let studentId = Number(url.searchParams.get("studentId")) || null;
  if (!studentId && (user.role === "STUDENT" || user.role === "PARENT")) {
    studentId = accessibleStudentIds(user)[0] ?? null;
    if (!studentId) return { items: [], total: 0, page, size, balance: 0 };
  }
  if (studentId) {
    const s = assertStudentAccess(user, studentId);
    const total = get<{ c: number }>("SELECT COUNT(*) AS c FROM xp_transactions WHERE user_id = ?", s.user_id)?.c ?? 0;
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
       FROM xp_transactions x LEFT JOIN users u ON u.id = x.created_by WHERE x.user_id = ? ORDER BY x.id DESC LIMIT ? OFFSET ?`,
      s.user_id,
      size,
      offset,
    );
    const balance = get<{ b: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS b FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL",
      s.user_id,
    )?.b ?? 0;
    return { items, total, page, size, balance: Number(balance), studentId, studentName: s.full_name ?? null };
  }

  if (!isAdmin(user)) throw forbidden("Укажите studentId");
  const total = get<{ c: number }>("SELECT COUNT(*) AS c FROM xp_transactions WHERE org_id = ?", orgId)?.c ?? 0;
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
  }>(
    `SELECT x.id, x.amount, x.reason, x.source_type, x.source_id, x.created_at, x.revoked_at, x.compensates_id, x.user_id,
            u.full_name AS student_name, s.id AS student_id
     FROM xp_transactions x JOIN users u ON u.id = x.user_id LEFT JOIN students s ON s.user_id = x.user_id
     WHERE x.org_id = ? ORDER BY x.id DESC LIMIT ? OFFSET ?`,
    orgId,
    size,
    offset,
  );
  return { items, total, page, size };
});
