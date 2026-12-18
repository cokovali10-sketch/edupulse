import { z } from "zod";
import { route, readJson, validate, badRequest, notFound } from "@/lib/api";
import { get } from "@/lib/db";
import { revokeXp } from "@/lib/gamification";
import { audit } from "@/lib/audit";

const schema = z.object({ transactionId: z.coerce.number().int().positive() });

/** Cancels an erroneous ledger entry with a compensating record. Admin only; never deletes history. */
export const POST = route({ permission: "xp.adjust" }, async (req, { user, ip }) => {
  const { transactionId } = validate(schema, await readJson(req));
  const tx = get<{ id: number; org_id: number; user_id: number; compensates_id: number | null; revoked_at: string | null }>(
    "SELECT id, org_id, user_id, compensates_id, revoked_at FROM xp_transactions WHERE id = ?",
    transactionId,
  );
  if (!tx) throw notFound("Транзакция не найдена");
  if (user.role !== "SUPER_ADMIN" && tx.org_id !== user.orgId) throw badRequest("Транзакция другого центра");
  const res = revokeXp(transactionId, user.id, user.name);
  audit({ orgId: tx.org_id, actorId: user.id, actorName: user.name, action: "xp.revoke", entityType: "xp_transaction", entityId: transactionId, meta: { compensatingId: res.compensatingId, userId: tx.user_id }, ip });
  return res;
});
