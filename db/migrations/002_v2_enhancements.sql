-- EduPulse 2.0 additive enhancements migration (backward-compatible)

ALTER TABLE courses ADD COLUMN cover_url TEXT;
ALTER TABLE courses ADD COLUMN duration_hours INTEGER;

ALTER TABLE assignments ADD COLUMN resource_url TEXT;

ALTER TABLE achievements ADD COLUMN category TEXT NOT NULL DEFAULT 'general';

CREATE INDEX IF NOT EXISTS idx_sessions_teacher ON sessions(teacher_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_assignments_org ON assignments(org_id, due_at);
CREATE INDEX IF NOT EXISTS idx_xp_source ON xp_transactions(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance(session_id, status);
