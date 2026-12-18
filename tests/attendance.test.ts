import { beforeEach, describe, expect, it } from "vitest";
import { get } from "@/lib/db";
import { completeSession, saveAttendance } from "@/lib/attendance";
import { xpBalance } from "@/lib/gamification";
import {
  addMember,
  createCourse,
  createGroup,
  createOrg,
  createParent,
  createSchedule,
  createSession,
  createStudent,
  createTeacher,
  createUser,
  freshDb,
  linkParent,
  sessionUser,
} from "./helpers";

describe("attendance journal", () => {
  let orgId: number;
  let adminId: number;
  let teacherId: number;
  let teacherUserId: number;
  let student1Id: number;
  let student1UserId: number;
  let student2Id: number;
  let student2UserId: number;
  let parentUserId: number;
  let sessionId: number;
  let groupId: number;
  let teacherRowId: number;

  beforeEach(() => {
    freshDb();
    orgId = createOrg();
    adminId = createUser(orgId, "admin@test.local", "ADMIN", "Admin");
    teacherUserId = createUser(orgId, "teacher@test.local", "TEACHER", "Teacher");
    teacherRowId = createTeacher(orgId, teacherUserId);
    student1UserId = createUser(orgId, "s1@test.local", "STUDENT", "Student One");
    student1Id = createStudent(orgId, student1UserId);
    student2UserId = createUser(orgId, "s2@test.local", "STUDENT", "Student Two");
    student2Id = createStudent(orgId, student2UserId);
    parentUserId = createUser(orgId, "parent@test.local", "PARENT", "Parent");
    const parentId = createParent(orgId, parentUserId);
    linkParent(parentId, student2Id);
    const courseId = createCourse(orgId);
    groupId = createGroup(orgId, teacherRowId, courseId);
    addMember(groupId, student1Id);
    addMember(groupId, student2Id);
    const scheduleId = createSchedule(orgId, groupId, teacherRowId, adminId);
    sessionId = createSession(orgId, scheduleId, groupId, teacherRowId);
  });

  it("awards XP once per mark and notifies the parent about an absence", () => {
    const teacher = sessionUser(teacherUserId, orgId, "TEACHER", "Teacher");
    const first = saveAttendance({
      user: teacher,
      sessionId,
      marks: [
        { studentId: student1Id, status: "PRESENT" },
        { studentId: student2Id, status: "PRESENT" },
      ],
    });
    expect(first).toHaveLength(2);
    expect(first.every((r) => r.xpAwarded > 0)).toBe(true);
    expect(xpBalance(student1UserId)).toBeGreaterThan(0);

    const repeat = saveAttendance({
      user: teacher,
      sessionId,
      marks: [
        { studentId: student1Id, status: "PRESENT" },
        { studentId: student2Id, status: "PRESENT" },
      ],
    });
    expect(repeat.every((r) => r.xpAwarded === 0)).toBe(true);

    const absent = saveAttendance({
      user: teacher,
      sessionId,
      marks: [{ studentId: student2Id, status: "ABSENT", note: "Без предупреждения" }],
    });
    expect(absent[0].xpRevoked).toBe(true);
    expect(xpBalance(student2UserId)).toBe(0);

    const notification = get<{ type: string; title: string }>(
      "SELECT type, title FROM notifications WHERE user_id = ? AND type = 'ABSENT'",
      parentUserId,
    );
    expect(notification?.type).toBe("ABSENT");
    expect(notification?.title).toContain("Student Two");
  });

  it("only staff with attendance.correct may change a completed session, with audit", () => {
    const teacher = sessionUser(teacherUserId, orgId, "TEACHER", "Teacher");
    const admin = sessionUser(adminId, orgId, "ADMIN", "Admin");
    saveAttendance({
      user: teacher,
      sessionId,
      marks: [
        { studentId: student1Id, status: "PRESENT" },
        { studentId: student2Id, status: "PRESENT" },
      ],
    });
    expect(completeSession(teacher, sessionId).already).toBe(false);

    expect(() =>
      saveAttendance({ user: teacher, sessionId, marks: [{ studentId: student1Id, status: "ABSENT" }] }),
    ).toThrow(/завершено/i);

    const corrected = saveAttendance({
      user: admin,
      sessionId,
      marks: [{ studentId: student1Id, status: "ABSENT", note: "Исправлено администратором" }],
    });
    expect(corrected[0].status).toBe("ABSENT");
    const auditRow = get<{ action: string; meta: string }>(
      "SELECT action, meta FROM audit_logs WHERE action = 'attendance.correct' ORDER BY id DESC LIMIT 1",
    );
    expect(auditRow?.action).toBe("attendance.correct");
    expect(auditRow?.meta).toContain("PRESENT");
    expect(auditRow?.meta).toContain("ABSENT");
  });

  it("rejects teachers of other groups and non-members", () => {
    const otherTeacherUser = createUser(orgId, "teacher2@test.local", "TEACHER", "Other Teacher");
    const otherTeacherRow = createTeacher(orgId, otherTeacherUser);
    const otherGroup = createGroup(orgId, otherTeacherRow, null, "Other Group");
    const otherSchedule = createSchedule(orgId, otherGroup, otherTeacherRow, adminId);
    const otherSession = createSession(orgId, otherSchedule, otherGroup, otherTeacherRow);
    const teacher = sessionUser(teacherUserId, orgId, "TEACHER", "Teacher");
    expect(() =>
      saveAttendance({ user: teacher, sessionId: otherSession, marks: [{ studentId: student1Id, status: "PRESENT" }] }),
    ).toThrow(/доступ/i);

    const outsiderId = createStudent(orgId, createUser(orgId, "outsider@test.local", "STUDENT", "Outsider"));
    expect(() =>
      saveAttendance({ user: teacher, sessionId, marks: [{ studentId: outsiderId, status: "PRESENT" }] }),
    ).toThrow(/не состоит/i);
    expect(groupId).toBeGreaterThan(0);
  });
});
