import { beforeEach, describe, expect, it } from "vitest";
import { run } from "@/lib/db";
import { assertGroupAccess, assertStudentAccess } from "@/lib/access";
import { invalidateRbacCache, roleHasPermission } from "@/lib/rbac";
import {
  addMember,
  createGroup,
  createOrg,
  createParent,
  createStudent,
  createTeacher,
  createUser,
  freshDb,
  linkParent,
  sessionUser,
} from "./helpers";

describe("RBAC and data scoping", () => {
  let orgA: number;
  let orgB: number;
  let teacherUserId: number;
  let teacherRowId: number;
  let groupA: number;
  let groupB: number;
  let studentAId: number;
  let studentAUserId: number;
  let studentBId: number;
  let parentUserId: number;

  beforeEach(() => {
    freshDb();
    orgA = createOrg("Center A");
    orgB = createOrg("Center B");
    teacherUserId = createUser(orgA, "t@test.local", "TEACHER", "Teacher A");
    teacherRowId = createTeacher(orgA, teacherUserId);
    groupA = createGroup(orgA, teacherRowId, null, "A-1");
    groupB = createGroup(orgB, null, null, "B-1");
    studentAUserId = createUser(orgA, "sa@test.local", "STUDENT", "Student A");
    studentAId = createStudent(orgA, studentAUserId);
    studentBId = createStudent(orgB, createUser(orgB, "sb@test.local", "STUDENT", "Student B"));
    addMember(groupA, studentAId);
    addMember(groupB, studentBId);
    parentUserId = createUser(orgA, "p@test.local", "PARENT", "Parent A");
    linkParent(createParent(orgA, parentUserId), studentAId);
  });

  it("uses the seeded permission matrix and honours database overrides", () => {
    expect(roleHasPermission("SUPER_ADMIN", "users.manage")).toBe(true);
    expect(roleHasPermission("ADMIN", "users.manage")).toBe(true);
    expect(roleHasPermission("STUDENT", "users.manage")).toBe(false);
    expect(roleHasPermission("TEACHER", "leaderboard.view")).toBe(true);

    run(
      `DELETE FROM role_permissions
       WHERE role_id = (SELECT id FROM roles WHERE name = 'TEACHER')
         AND permission_id = (SELECT id FROM permissions WHERE code = 'leaderboard.view')`,
    );
    invalidateRbacCache();
    expect(roleHasPermission("TEACHER", "leaderboard.view")).toBe(false);

    run(
      `INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
       SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = 'TEACHER' AND p.code = 'leaderboard.view'`,
    );
    invalidateRbacCache();
    expect(roleHasPermission("TEACHER", "leaderboard.view")).toBe(true);
  });

  it("scopes students by role and organisation", () => {
    const teacher = sessionUser(teacherUserId, orgA, "TEACHER", "Teacher A");
    const student = sessionUser(studentAUserId, orgA, "STUDENT", "Student A");
    const parent = sessionUser(parentUserId, orgA, "PARENT", "Parent A");
    const adminA = sessionUser(createUser(orgA, "adm@test.local", "ADMIN", "Admin A"), orgA, "ADMIN", "Admin A");
    const superAdmin = sessionUser(createUser(null, "root@test.local", "SUPER_ADMIN", "Root"), null, "SUPER_ADMIN", "Root");

    expect(assertStudentAccess(teacher, studentAId).id).toBe(studentAId);
    expect(assertStudentAccess(student, studentAId).id).toBe(studentAId);
    expect(assertStudentAccess(parent, studentAId).id).toBe(studentAId);
    expect(assertStudentAccess(adminA, studentAId).id).toBe(studentAId);
    expect(assertStudentAccess(superAdmin, studentBId).id).toBe(studentBId);

    expect(() => assertStudentAccess(teacher, studentBId)).toThrow();
    expect(() => assertStudentAccess(parent, studentBId)).toThrow();
    expect(() => assertStudentAccess(student, studentBId)).toThrow();
    expect(() => assertStudentAccess(adminA, studentBId)).toThrow(/другому центру/);
  });

  it("scopes groups by role and organisation", () => {
    const teacher = sessionUser(teacherUserId, orgA, "TEACHER", "Teacher A");
    const student = sessionUser(studentAUserId, orgA, "STUDENT", "Student A");
    const parent = sessionUser(parentUserId, orgA, "PARENT", "Parent A");
    const adminA = sessionUser(createUser(orgA, "adm2@test.local", "ADMIN", "Admin A"), orgA, "ADMIN", "Admin A");

    expect(assertGroupAccess(teacher, groupA).id).toBe(groupA);
    expect(assertGroupAccess(student, groupA).id).toBe(groupA);
    expect(assertGroupAccess(parent, groupA).id).toBe(groupA);
    expect(assertGroupAccess(adminA, groupA).id).toBe(groupA);

    expect(() => assertGroupAccess(teacher, groupB)).toThrow();
    expect(() => assertGroupAccess(student, groupB)).toThrow();
    expect(() => assertGroupAccess(parent, groupB)).toThrow();
    expect(() => assertGroupAccess(adminA, groupB)).toThrow(/другого центра/);
  });
});
