import { beforeEach, describe, expect, it } from "vitest";
import { get, insert } from "@/lib/db";
import { awardXp, xpBalance } from "@/lib/gamification";
import { childrenOfParent } from "@/lib/access";
import { createOrg, createParent, createStudent, createUser, freshDb, linkParent } from "./helpers";

describe("EduPulse X security, Live Academy & Knowledge Map scoping", () => {
  beforeEach(() => {
    freshDb();
  });

  it("prevents duplicate XP farming for the same Live Academy event", () => {
    const org = createOrg("Academy Org", "academy-org");
    const uId = createUser(org, "stu@academy.test", "STUDENT");
    createStudent(org, uId);

    const eventId = insert(
      `INSERT INTO academy_events (org_id, title, description, event_type, xp_reward, starts_at, ends_at)
       VALUES (?, 'Sprint', 'Complete sprint', 'challenge', 75, datetime('now'), datetime('now', '+7 days'))`,
      org,
    );

    const r1 = awardXp({ orgId: org, userId: uId, amount: 75, reason: "Live Academy: Sprint", sourceType: "academy_event", sourceId: String(eventId) });
    const r2 = awardXp({ orgId: org, userId: uId, amount: 75, reason: "Live Academy: Sprint", sourceType: "academy_event", sourceId: String(eventId) });

    expect(r1.awarded).toBe(true);
    expect(r2.duplicate).toBe(true);
    expect(xpBalance(uId)).toBe(75);
  });

  it("scopes parent children strictly to linked students", () => {
    const org = createOrg("Scope Org", "scope-org");
    const pUser = createUser(org, "parent@scope.test", "PARENT");
    const pId = createParent(org, pUser);

    const sUser1 = createUser(org, "kid1@scope.test", "STUDENT");
    const s1 = createStudent(org, sUser1);
    const sUser2 = createUser(org, "kid2@scope.test", "STUDENT");
    const s2 = createStudent(org, sUser2);

    linkParent(pId, s1);

    const kids = childrenOfParent(pUser);
    expect(kids.map((k) => k.id)).toEqual([s1]);
    expect(kids.some((k) => k.id === s2)).toBe(false);

    const ev = get<{ c: number }>("SELECT COUNT(*) AS c FROM academy_events WHERE org_id = ?", org);
    expect(ev?.c ?? 0).toBe(0);
  });
});
