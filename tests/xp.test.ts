import { beforeEach, describe, expect, it } from "vitest";
import { all, get } from "@/lib/db";
import { awardXp, computeLevelState, revokeXp, xpBalance } from "@/lib/gamification";
import { createOrg, createUser, freshDb } from "./helpers";

interface LedgerRow {
  id: number;
  amount: number;
  source_id: string;
  revoked_at: string | null;
  compensates_id: number | null;
}

describe("XP ledger", () => {
  let orgId: number;
  let userId: number;

  beforeEach(() => {
    freshDb();
    orgId = createOrg();
    userId = createUser(orgId, "xp-student@test.local", "STUDENT", "XP Student");
  });

  it("awards once per event and never double-awards", () => {
    const first = awardXp({ orgId, userId, amount: 10, reason: "Проект", sourceType: "project", sourceId: "1" });
    expect(first.awarded).toBe(true);
    expect(first.duplicate).toBe(false);
    expect(xpBalance(userId)).toBe(10);

    const second = awardXp({ orgId, userId, amount: 10, reason: "Проект", sourceType: "project", sourceId: "1" });
    expect(second.awarded).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(xpBalance(userId)).toBe(10);
    expect(all<LedgerRow>("SELECT * FROM xp_transactions WHERE user_id = ?", userId)).toHaveLength(1);
  });

  it("revokes by appending a compensating entry and keeps the original history", () => {
    const award = awardXp({ orgId, userId, amount: 25, reason: "Ручное начисление", sourceType: "manual", sourceId: "a" });
    const revoke = revokeXp(award.txId!, null, "tester");

    expect(revoke.balance).toBe(0);
    const rows = all<LedgerRow>("SELECT id, amount, source_id, revoked_at, compensates_id FROM xp_transactions WHERE user_id = ? ORDER BY id", userId);
    expect(rows).toHaveLength(2);
    expect(rows[0].revoked_at).toBeTruthy();
    expect(rows[1].amount).toBe(-25);
    expect(rows[1].compensates_id).toBe(rows[0].id);
    expect(xpBalance(userId)).toBe(0);

    // The compensating entry itself can never be revoked again.
    expect(() => revokeXp(rows[1].id, null, null)).toThrow();
    expect(() => revokeXp(rows[0].id, null, null)).toThrow();
  });

  it("allows a fresh award after revocation under a new ledger key", () => {
    const first = awardXp({ orgId, userId, amount: 10, reason: "Посещаемость", sourceType: "attendance", sourceId: "5" });
    revokeXp(first.txId!, null, null);
    const again = awardXp({ orgId, userId, amount: 10, reason: "Посещаемость", sourceType: "attendance", sourceId: "5" });

    expect(again.awarded).toBe(true);
    expect(xpBalance(userId)).toBe(10);
    const active = get<{ source_id: string }>(
      "SELECT source_id FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL",
      userId,
    );
    expect(active?.source_id).toBe("5#2");
  });

  it("rejects zero amounts and computes levels from the balance", () => {
    expect(() => awardXp({ orgId, userId, amount: 0, reason: "bad", sourceType: "manual", sourceId: "z" })).toThrow();
    awardXp({ orgId, userId, amount: 150, reason: "Тест", sourceType: "manual", sourceId: "level" });
    const state = computeLevelState(userId, orgId);
    expect(state.xp).toBe(150);
    expect(state.level.level).toBe(2);
    expect(state.progress).toBeGreaterThan(0);
    expect(state.progress).toBeLessThanOrEqual(100);
  });
});
