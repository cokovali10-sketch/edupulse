-- EduPulse X additive migration (Live Academy & search/notification indexes)

CREATE TABLE IF NOT EXISTS academy_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'challenge', -- challenge | tournament | season | team_goal
  xp_reward INTEGER NOT NULL DEFAULT 50,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academy_participations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES academy_events(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'joined', -- joined | completed
  progress INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT,
  UNIQUE(event_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_academy_events_org ON academy_events(org_id, ends_at);
CREATE INDEX IF NOT EXISTS idx_academy_part_student ON academy_participations(student_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, read_at, created_at);
