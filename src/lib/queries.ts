import { all, get } from "./db";

export function attendanceRowsForStudent(studentId: number, limit = 50) {
  return all<{
    id: number;
    status: string;
    note: string | null;
    starts_at: string;
    ends_at: string;
    topic: string | null;
    group_id: number;
    group_name: string;
    session_id: number;
    updated_at: string;
  }>(
    `SELECT a.id, a.status, a.note, s.starts_at, s.ends_at, s.topic, g.id AS group_id, g.name AS group_name, s.id AS session_id, a.updated_at
     FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
     WHERE a.student_id = ? ORDER BY s.starts_at DESC LIMIT ?`,
    studentId,
    limit,
  );
}

export function fullNameOf(userId: number): string {
  return get<{ full_name: string }>("SELECT full_name FROM users WHERE id = ?", userId)?.full_name ?? "—";
}
