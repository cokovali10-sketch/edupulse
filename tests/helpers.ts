import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, insert, migrate } from "@/lib/db";
import { invalidateRbacCache, seedRbac, type Role } from "@/lib/rbac";
import type { SessionUser } from "@/lib/auth";

/** Creates an isolated temporary SQLite database with the real schema and default RBAC matrix. */
export function freshDb(): void {
  closeDb();
  const dir = mkdtempSync(path.join(os.tmpdir(), "edupulse-test-"));
  process.env.DATABASE_PATH = path.join(dir, "test.db");
  migrate();
  invalidateRbacCache();
  seedRbac();
}

export function createOrg(name = "Test Center", slug = `test-center-${Math.random().toString(36).slice(2, 8)}`): number {
  return insert("INSERT INTO organizations (name, slug, timezone) VALUES (?, ?, 'Europe/Moscow')", name, slug);
}

export function createUser(orgId: number | null, email: string, role: Role, fullName = "Test User"): number {
  return insert(
    "INSERT INTO users (org_id, email, password_hash, full_name, role) VALUES (?, ?, 'not-a-real-hash', ?, ?)",
    orgId,
    email,
    fullName,
    role,
  );
}

export function createStudent(orgId: number, userId: number, grade = "8 класс"): number {
  return insert("INSERT INTO students (user_id, org_id, grade) VALUES (?, ?, ?)", userId, orgId, grade);
}

export function createTeacher(orgId: number, userId: number, specialization = "Программирование"): number {
  return insert("INSERT INTO teachers (user_id, org_id, specialization) VALUES (?, ?, ?)", userId, orgId, specialization);
}

export function createParent(orgId: number, userId: number): number {
  return insert("INSERT INTO parents (user_id, org_id) VALUES (?, ?)", userId, orgId);
}

export function linkParent(parentId: number, studentId: number): void {
  insert("INSERT INTO parent_student_relations (parent_id, student_id) VALUES (?, ?)", parentId, studentId);
}

export function createCourse(orgId: number, title = "Python"): number {
  return insert("INSERT INTO courses (org_id, title) VALUES (?, ?)", orgId, title);
}

export function createGroup(orgId: number, teacherId: number | null, courseId: number | null, name = "Group A"): number {
  return insert("INSERT INTO groups (org_id, teacher_id, course_id, name) VALUES (?, ?, ?, ?)", orgId, teacherId, courseId, name);
}

export function addMember(groupId: number, studentId: number): void {
  insert("INSERT INTO group_members (group_id, student_id) VALUES (?, ?)", groupId, studentId);
}

export function createSchedule(orgId: number, groupId: number, teacherId: number | null, createdBy: number | null): number {
  const starts = new Date(Date.now() + 3600_000).toISOString();
  const ends = new Date(Date.now() + 7200_000).toISOString();
  return insert(
    "INSERT INTO schedules (org_id, group_id, teacher_id, title, starts_at, ends_at, created_by) VALUES (?, ?, ?, 'Урок', ?, ?, ?)",
    orgId,
    groupId,
    teacherId,
    starts,
    ends,
    createdBy,
  );
}

export function createSession(orgId: number, scheduleId: number, groupId: number, teacherId: number | null): number {
  const starts = new Date(Date.now() + 3600_000).toISOString();
  const ends = new Date(Date.now() + 7200_000).toISOString();
  return insert(
    "INSERT INTO sessions (org_id, schedule_id, group_id, teacher_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, 'ONGOING')",
    orgId,
    scheduleId,
    groupId,
    teacherId,
    starts,
    ends,
  );
}

export function sessionUser(id: number, orgId: number | null, role: Role, name = "Test User"): SessionUser {
  return {
    id,
    orgId,
    branchId: null,
    role,
    name,
    email: `${role.toLowerCase()}${id}@test.local`,
    avatarColor: null,
    isDemo: false,
  };
}
