import { beforeEach, describe, expect, it } from "vitest";
import { all, get, insert, run } from "@/lib/db";
import { assertGroupAccess, assertStudentAccess } from "@/lib/access";
import { adminDashboard, studentDashboard, studentGroupProgress, teacherDashboard } from "@/lib/dashboard";
import { achievementProgress, awardXp, leaderboard, revokeXp, studentAchievements } from "@/lib/gamification";
import { saveAttendance } from "@/lib/attendance";
import { resolveReportScope } from "@/lib/reports";
import { roleAnswer } from "@/lib/telegram-bot";
import { addMember, createCourse, createGroup, createOrg, createParent, createSchedule, createSession, createStudent, createTeacher, createUser, freshDb, linkParent, sessionUser } from "./helpers";

describe("EduPulse 2.0 regressions & analytics", () => {
  beforeEach(() => {
    freshDb();
  });

  it("isolates cross-org access on groups, students, and reports", () => {
    const org1 = createOrg("Center One", "center-one");
    const org2 = createOrg("Center Two", "center-two");

    const admin1 = sessionUser(createUser(org1, "a1@test.local", "ADMIN"), org1, "ADMIN");
    const admin2 = sessionUser(createUser(org2, "a2@test.local", "ADMIN"), org2, "ADMIN");

    const tUser2 = createUser(org2, "t2@test.local", "TEACHER");
    const t2 = createTeacher(org2, tUser2);
    const sUser2 = createUser(org2, "s2@test.local", "STUDENT");
    const s2 = createStudent(org2, sUser2);
    const g2 = createGroup(org2, t2, null, "Org2 Group");
    addMember(g2, s2);

    expect(() => assertGroupAccess(admin1, g2)).toThrow();
    expect(() => assertStudentAccess(admin1, s2)).toThrow();
    expect(assertGroupAccess(admin2, g2).id).toBe(g2);

    expect(() => resolveReportScope(admin1, org1, new URL(`http://localhost/api/reports/overview?teacherId=${t2}`))).toThrow();
    expect(resolveReportScope(admin2, org2, new URL(`http://localhost/api/reports/overview?teacherId=${t2}`)).groupIds).toEqual([g2]);
  });

  it("prevents duplicate XP on resubmitted assignment review & tracks achievement progress", () => {
    const org = createOrg();
    const admin = createUser(org, "a@test.local", "ADMIN");
    const sUser = createUser(org, "s@test.local", "STUDENT");
    const sid = createStudent(org, sUser);
    const course = createCourse(org, "Python");
    const group = createGroup(org, null, course, "Py-101");
    addMember(group, sid);

    const aId = insert(
      "INSERT INTO achievements (org_id, code, name, description, icon, rarity, category, condition_type, condition_value, xp_reward) VALUES (?, 'XP50', '50 XP', 'Earn 50 XP', 'star', 'common', 'progress', 'XP_TOTAL', 50, 10)",
      org,
    );

    const xp1 = awardXp({
      orgId: org,
      userId: sUser,
      amount: 30,
      reason: "Задание #1",
      sourceType: "assignment",
      sourceId: "sub-1#1",
      createdBy: admin,
    });
    expect(xp1.awarded).toBe(true);

    // Revoke like RETURNED, then re-award with #2
    revokeXp(xp1.txId!, admin, "Admin");
    const xp2 = awardXp({
      orgId: org,
      userId: sUser,
      amount: 30,
      reason: "Задание #1",
      sourceType: "assignment",
      sourceId: "sub-1#2",
      createdBy: admin,
    });
    expect(xp2.awarded).toBe(true);

    const totalRow = get<{ s: number }>("SELECT COALESCE(SUM(amount), 0) AS s FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL", sUser);
    expect(Number(totalRow?.s)).toBe(30);

    const prog = achievementProgress(sid, org);
    expect(prog[aId]).toEqual({ current: 30, target: 50, percent: 60, category: "progress" });

    // Award another 25 XP -> triggers XP50 achievement automatically
    awardXp({ orgId: org, userId: sUser, amount: 25, reason: "Бонус", sourceType: "manual", sourceId: "m1", createdBy: admin });
    const awarded = studentAchievements(sid);
    expect(awarded.map((a) => a.code)).toContain("XP50");
  });

  it("attendance replacement from PRESENT to LATE does not falsely flag xpRevoked", () => {
    const org = createOrg();
    const tUser = createUser(org, "t@test.local", "TEACHER");
    const tId = createTeacher(org, tUser);
    const sUser = createUser(org, "s@test.local", "STUDENT");
    const sid = createStudent(org, sUser);
    const group = createGroup(org, tId, null, "G1");
    addMember(group, sid);
    const sc = createSchedule(org, group, tId, tUser);
    const sess = createSession(org, sc, group, tId);

    const teacher = sessionUser(tUser, org, "TEACHER");
    const first = saveAttendance({ user: teacher, sessionId: sess, marks: [{ studentId: sid, status: "PRESENT" }] });
    expect(first[0]?.xpAwarded).toBeGreaterThan(0);

    const second = saveAttendance({ user: teacher, sessionId: sess, marks: [{ studentId: sid, status: "LATE" }] });
    expect(second[0]?.xpRevoked).toBe(false);
    expect(second[0]?.xpAwarded).toBeGreaterThan(0);
  });

  it("computes real-DB analytics for Admin, Teacher, Student, Parent and courseId in studentGroupProgress", async () => {
    const org = createOrg();
    const tUser = createUser(org, "t@test.local", "TEACHER", "Преподаватель");
    const tId = createTeacher(org, tUser);
    const sUser = createUser(org, "s@test.local", "STUDENT", "Ученик Тест");
    const sid = createStudent(org, sUser);
    const pUser = createUser(org, "p@test.local", "PARENT", "Родитель");
    const pId = createParent(org, pUser);
    linkParent(pId, sid);

    const course = createCourse(org, "Web Dev");
    const group = createGroup(org, tId, course, "Web-1");
    addMember(group, sid);
    const sc = createSchedule(org, group, tId, tUser);
    const sess = createSession(org, sc, group, tId);
    const teacher = sessionUser(tUser, org, "TEACHER");
    saveAttendance({ user: teacher, sessionId: sess, marks: [{ studentId: sid, status: "ABSENT" }] });

    const adm = adminDashboard(org, { period: "week" });
    expect(adm.totals.students).toBe(1);
    expect(adm.attendance.absent).toBe(1);
    expect(adm.coursePopularity[0]?.title).toBe("Web Dev");

    const tch = teacherDashboard(sessionUser(tUser, org, "TEACHER"), { period: "week" });
    expect(tch.counts.groups).toBe(1);
    expect(tch.groupAttendance[0]?.name).toBe("Web-1");

    const gp = studentGroupProgress(sid);
    expect(gp[0]?.courseId).toBe(course);

    const std = studentDashboard(sessionUser(sUser, org, "STUDENT"), { period: "week" });
    expect(std?.xpSeries.length).toBe(7);

    // Telegram roleAnswer handles uppercase keyboard strings cleanly
    const tgRes = await roleAnswer(sessionUser(sUser, org, "STUDENT"), "РАСПИСАНИЕ");
    expect(tgRes).toContain("Урок");
    expect(all("SELECT id FROM notifications WHERE user_id = ?", pUser).length).toBeGreaterThanOrEqual(1);

    // Leaderboard group scope works even if publicLeaderboard is disabled
    run("UPDATE organizations SET settings = ? WHERE id = ?", JSON.stringify({ gamification: { leaderboardEnabled: true, publicLeaderboard: false } }), org);
    const lb = leaderboard({ orgId: org, scope: "group", scopeId: group });
    expect(lb.enabled).toBe(true);
    expect(lb.rows.length).toBe(1);
  });
});
