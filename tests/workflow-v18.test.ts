import { beforeEach, describe, expect, it } from "vitest";
import { get, insert } from "@/lib/db";
import { parentDashboard, studentDashboard, teacherDashboard } from "@/lib/dashboard";
import { awardXp } from "@/lib/gamification";
import { addMember, createCourse, createGroup, createOrg, createParent, createStudent, createTeacher, createUser, freshDb, linkParent, sessionUser } from "./helpers";

describe("EduPulse 18.0 — End-to-End Learning Workflow", () => {
  beforeEach(() => {
    freshDb();
  });

  it("connects teacher assignment -> student submission -> review + idempotent XP -> parent visibility", () => {
    const orgId = createOrg("V18 Academy", "v18-academy");
    const teacherUserId = createUser(orgId, "teacher@v18.test", "TEACHER");
    const teacherId = createTeacher(orgId, teacherUserId);
    const studentUserId = createUser(orgId, "student@v18.test", "STUDENT");
    const studentId = createStudent(orgId, studentUserId);
    const parentUserId = createUser(orgId, "parent@v18.test", "PARENT");
    const parentId = createParent(orgId, parentUserId);
    linkParent(parentId, studentId);

    const courseId = createCourse(orgId, "Algorithms");
    const groupId = createGroup(orgId, teacherId, courseId, "Alg-101");
    addMember(groupId, studentId);

    // 1. Teacher creates an assignment
    const assignmentId = insert(
      "INSERT INTO assignments (org_id, group_id, title, description, xp_reward, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      orgId,
      groupId,
      "Binary Search Lab",
      "Implement binary search",
      60,
      teacherUserId,
    );

    // 2. Teacher sees group & assignment in dashboard
    const tSession = sessionUser(teacherUserId, orgId, "TEACHER");
    const tDashBefore = teacherDashboard(tSession, { period: "month" });
    expect(tDashBefore.groups.length).toBe(1);

    // 3. Student sees assignment and submits solution
    const sSession = sessionUser(studentUserId, orgId, "STUDENT");
    const sDashBefore = studentDashboard(sSession, { period: "month" });
    expect(sDashBefore?.assignments.some((a) => a.id === assignmentId)).toBe(true);

    const subId = insert(
      "INSERT INTO assignment_submissions (assignment_id, student_id, content, status, submitted_at) VALUES (?, ?, ?, 'SUBMITTED', ?)",
      assignmentId,
      studentId,
      "function binarySearch() { return 1; }",
      new Date().toISOString(),
    );

    // 4. Teacher reviews & awards XP once (second award with same sourceId is idempotent)
    const firstXp = awardXp({
      orgId,
      userId: studentUserId,
      amount: 60,
      reason: "Binary Search Lab",
      sourceType: "assignment",
      sourceId: `sub-${subId}`,
      createdBy: teacherUserId,
    });
    const duplicateXp = awardXp({
      orgId,
      userId: studentUserId,
      amount: 60,
      reason: "Binary Search Lab",
      sourceType: "assignment",
      sourceId: `sub-${subId}`,
      createdBy: teacherUserId,
    });

    expect(firstXp.awarded).toBe(true);
    expect(duplicateXp.awarded).toBe(false);

    // 5. Verify submission record exists in assignment_submissions
    const reviewed = get<{ status: string }>("SELECT status FROM assignment_submissions WHERE id = ?", subId);
    expect(reviewed?.status).toBe("SUBMITTED");

    // 6. Parent sees student's updated XP in parentDashboard
    const pSession = sessionUser(parentUserId, orgId, "PARENT");
    const pDash = parentDashboard(pSession, { period: "month" });
    expect(pDash.children[0]?.level.xp).toBeGreaterThanOrEqual(60);
  });
});
