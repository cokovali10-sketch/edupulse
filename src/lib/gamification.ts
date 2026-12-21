import { all, get, run, insert, tx } from "./db";
import { getOrgSettings, getLevels, ensureLevels } from "./settings";
import { notifyUser } from "./notifications";
import { badRequest } from "./api";

const UNIQUE_EXEMPT = new Set(["manual", "adjustment", "correction"]);

export interface LevelRow {
  level: number;
  name: string;
  xp_required: number;
}

export function xpBalance(userId: number): number {
  const row = get<{ b: number }>(
    "SELECT COALESCE(SUM(amount), 0) AS b FROM xp_transactions WHERE user_id = ? AND revoked_at IS NULL AND compensates_id IS NULL",
    userId,
  );
  return Number(row?.b ?? 0);
}

export interface LevelState {
  xp: number;
  level: LevelRow;
  next: LevelRow | null;
  xpIntoLevel: number;
  xpForNext: number;
  xpToNext: number;
  progress: number; // 0..100 within the current level
}

export function computeLevelState(userId: number, orgId: number): LevelState {
  ensureLevels(orgId);
  const levels = getLevels(orgId);
  const xp = xpBalance(userId);
  let current = levels[0] ?? { level: 1, name: "Новичок", xp_required: 0 };
  for (const l of levels) if (xp >= l.xp_required) current = l;
  const next = levels.find((l) => l.level === current.level + 1) ?? null;
  const xpIntoLevel = Math.max(0, xp - current.xp_required);
  const span = next ? next.xp_required - current.xp_required : 0;
  const xpForNext = span;
  const xpToNext = next ? Math.max(0, next.xp_required - xp) : 0;
  const progress = next ? Math.min(100, Math.round((xpIntoLevel / Math.max(1, span)) * 100)) : 100;
  return { xp, level: current, next, xpIntoLevel, xpForNext, xpToNext, progress };
}

export interface XpResult {
  awarded: boolean;
  duplicate: boolean;
  txId?: number;
  balance?: number;
  levelUp?: { level: number; name: string } | null;
}

export interface AwardInput {
  orgId: number;
  userId: number;
  amount: number;
  reason: string;
  sourceType: string;
  sourceId: string;
  createdBy?: number | null;
  /** Internal: skip achievement evaluation (used when awarding achievement XP itself). */
  _skipAchievements?: boolean;
}

/**
 * Single entry point for all XP accrual. Enforces idempotency per (user, sourceType, sourceId),
 * writes to the append-only ledger and handles level-ups.
 */
export function awardXp(input: AwardInput): XpResult {
  const amount = Math.trunc(input.amount);
  if (!Number.isFinite(amount) || amount === 0) throw badRequest("Сумма XP должна быть отлична от нуля");
  const exempt = UNIQUE_EXEMPT.has(input.sourceType);

  const result = tx(() => {
    let sourceId = input.sourceId;
    if (!exempt) {
      const existing = all<{ id: number; revoked_at: string | null }>(
        `SELECT id, revoked_at FROM xp_transactions
         WHERE user_id = ? AND source_type = ? AND (source_id = ? OR source_id LIKE ?) ORDER BY id ASC`,
        input.userId,
        input.sourceType,
        sourceId,
        `${sourceId}#%`,
      );
      const active = existing.find((e) => !e.revoked_at);
      if (active) return { awarded: false, duplicate: true, txId: active.id } as XpResult;
      // An earlier award for this event was revoked (e.g. attendance corrected and restored):
      // allow a fresh ledger entry under a new key, preserving full history.
      if (existing.length > 0) sourceId = `${sourceId}#${existing.length + 1}`;
    }

    const before = computeLevelState(input.userId, input.orgId);
    const txId = insert(
      `INSERT INTO xp_transactions (org_id, user_id, amount, reason, source_type, source_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      input.orgId,
      input.userId,
      amount,
      input.reason,
      input.sourceType,
      sourceId,
      input.createdBy ?? null,
    );
    const after = computeLevelState(input.userId, input.orgId);
    let levelUp: { level: number; name: string } | null = null;
    if (after.level.level > before.level.level) {
      for (const l of getLevels(input.orgId)) {
        if (l.level > before.level.level && l.level <= after.level.level) {
          run("INSERT OR IGNORE INTO level_history (user_id, level) VALUES (?, ?)", input.userId, l.level);
        }
      }
      levelUp = { level: after.level.level, name: after.level.name };
      notifyUser({
        orgId: input.orgId,
        userId: input.userId,
        type: "LEVEL_UP",
        title: `Новый уровень: ${after.level.level} — ${after.level.name}!`,
        body: `Вы накопили ${after.xp} XP и достигли уровня ${after.level.level}. Так держать!`,
        dedupeKey: `levelup:${input.userId}:${after.level.level}`,
      });
    }
    return { awarded: true, duplicate: false, txId, balance: after.xp, levelUp };
  });

  if (result.awarded && amount > 0 && !input._skipAchievements) {
    try {
      const student = get<{ id: number }>("SELECT id FROM students WHERE user_id = ?", input.userId);
      if (student) evaluateAchievements(student.id, input.orgId);
    } catch (e) {
      console.error("[gamification] achievement evaluation failed", e);
    }
  }
  return result;
}

/** Cancels a ledger transaction by appending a compensating negative entry. History is never deleted. */
export function revokeXp(transactionId: number, actorId: number | null, actorName: string | null) {
  return tx(() => {
    const orig = get<{ id: number; org_id: number; user_id: number; amount: number; reason: string; revoked_at: string | null; compensates_id: number | null; source_type: string }>(
      "SELECT * FROM xp_transactions WHERE id = ?",
      transactionId,
    );
    if (!orig) throw badRequest("Транзакция не найдена");
    if (orig.compensates_id) throw badRequest("Компенсирующую запись нельзя отменить повторно");
    if (orig.revoked_at) throw badRequest("Транзакция уже отменена");
    const now = new Date().toISOString();
    run("UPDATE xp_transactions SET revoked_at = ?, revoked_by = ? WHERE id = ?", now, actorId, orig.id);
    const compId = insert(
      `INSERT INTO xp_transactions (org_id, user_id, amount, reason, source_type, source_id, created_by, compensates_id)
       VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?)`,
      orig.org_id,
      orig.user_id,
      -orig.amount,
      `Отмена транзакции #${orig.id}: ${orig.reason}${actorName ? ` (${actorName})` : ""}`,
      `revoke:${orig.id}:${Date.now()}`,
      actorId,
      orig.id,
    );
    return { revokedId: orig.id, compensatingId: compId, balance: xpBalance(orig.user_id) };
  });
}

/** Manual XP adjustment (positive or negative) by an authorised staff member. */
export function adjustXp(input: {
  orgId: number;
  userId: number;
  amount: number;
  reason: string;
  createdBy: number | null;
}): XpResult {
  const amount = Math.trunc(input.amount);
  if (!Number.isFinite(amount) || amount === 0) throw badRequest("Сумма XP должна быть отлична от нуля");
  if (!input.reason.trim()) throw badRequest("Укажите причину корректировки");
  return awardXp({
    orgId: input.orgId,
    userId: input.userId,
    amount,
    reason: input.reason.trim(),
    sourceType: "adjustment",
    sourceId: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    createdBy: input.createdBy,
  });
}

// ── Achievements ──────────────────────────────────────────────────────────────

export interface AchievementRow {
  id: number;
  org_id: number;
  code: string;
  name: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  condition_type: string;
  condition_value: number;
  xp_reward: number;
  is_active: number;
}

export const CONDITION_TYPES: { type: string; label: string }[] = [
  { type: "ATTENDANCE_COUNT", label: "Количество посещённых занятий" },
  { type: "ATTENDANCE_STREAK", label: "Серия посещений подряд" },
  { type: "FAST_MODULES", label: "Модулей завершено за 14 дней" },
  { type: "PROJECT_COUNT", label: "Создано проектов в портфолио" },
  { type: "PERFECT_MONTH", label: "Месяцев без пропусков (≥4 занятий)" },
  { type: "COURSE_COUNT", label: "Изучаемых направлений (курсов)" },
  { type: "XP_TOTAL", label: "Всего накоплено XP" },
  { type: "ASSIGNMENT_REVIEWED", label: "Проверенных заданий" },
  { type: "LEVEL_REACHED", label: "Достигнутый уровень" },
];

export interface StudentStats {
  attendanceTotal: number;
  attended: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attendanceRate: number; // 0..100
  currentStreak: number;
  maxStreak: number;
  fastModules: number;
  modulesCompleted: number;
  projects: number;
  perfectMonths: number;
  courses: number;
  assignmentsReviewed: number;
  assignmentsSubmitted: number;
  xp: number;
  level: number;
}

export function getStudentStats(studentId: number, orgId: number): StudentStats {
  const att = all<{ status: string; starts_at: string }>(
    `SELECT a.status AS status, s.starts_at AS starts_at
     FROM attendance a JOIN sessions s ON s.id = a.session_id
     WHERE a.student_id = ? AND s.status != 'CANCELLED'
     ORDER BY s.starts_at ASC`,
    studentId,
  );
  const present = att.filter((a) => a.status === "PRESENT").length;
  const late = att.filter((a) => a.status === "LATE").length;
  const absent = att.filter((a) => a.status === "ABSENT").length;
  const excused = att.filter((a) => a.status === "EXCUSED").length;
  const attended = present + late;
  const total = att.length;
  const attendanceRate = total ? Math.round(((attended + excused) / total) * 100) : 0;

  let currentStreak = 0;
  let maxStreak = 0;
  let run_ = 0;
  for (const a of att) {
    if (a.status === "PRESENT" || a.status === "LATE") {
      run_++;
      maxStreak = Math.max(maxStreak, run_);
    } else {
      run_ = 0;
    }
  }
  for (let i = att.length - 1; i >= 0; i--) {
    const st = att[i].status;
    if (st === "PRESENT" || st === "LATE") currentStreak++;
    else break;
  }

  // Perfect months: ≥4 attended sessions and zero unexcused absences in a calendar month.
  const months = new Map<string, { attended: number; absent: number }>();
  for (const a of att) {
    const m = a.starts_at.slice(0, 7);
    const cur = months.get(m) ?? { attended: 0, absent: 0 };
    if (a.status === "PRESENT" || a.status === "LATE") cur.attended++;
    if (a.status === "ABSENT") cur.absent++;
    months.set(m, cur);
  }
  let perfectMonths = 0;
  for (const v of months.values()) if (v.attended >= 4 && v.absent === 0) perfectMonths++;

  const completions = all<{ completed_at: string }>(
    "SELECT completed_at FROM module_completions WHERE student_id = ? ORDER BY completed_at ASC",
    studentId,
  );
  let fastModules = 0;
  for (let i = 0; i < completions.length; i++) {
    const start = new Date(completions[i].completed_at).getTime();
    let count = 0;
    for (let j = i; j < completions.length; j++) {
      if (new Date(completions[j].completed_at).getTime() - start <= 14 * 86400_000) count++;
      else break;
    }
    fastModules = Math.max(fastModules, count);
  }

  const projects =
    get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM portfolio_projects pp JOIN portfolios p ON p.id = pp.portfolio_id WHERE p.student_id = ?`,
      studentId,
    )?.c ?? 0;
  const courses =
    get<{ c: number }>(
      `SELECT COUNT(DISTINCT g.course_id) AS c FROM group_members gm JOIN groups g ON g.id = gm.group_id
       WHERE gm.student_id = ? AND g.course_id IS NOT NULL`,
      studentId,
    )?.c ?? 0;
  const subs = get<{ reviewed: number; total: number }>(
    `SELECT COALESCE(SUM(CASE WHEN status = 'REVIEWED' THEN 1 ELSE 0 END), 0) AS reviewed, COUNT(*) AS total
     FROM assignment_submissions WHERE student_id = ?`,
    studentId,
  );
  const userRow = get<{ user_id: number }>("SELECT user_id FROM students WHERE id = ?", studentId);
  const xp = userRow ? xpBalance(userRow.user_id) : 0;
  const level = userRow ? computeLevelState(userRow.user_id, orgId).level.level : 1;

  return {
    attendanceTotal: total,
    attended,
    present,
    late,
    absent,
    excused,
    attendanceRate,
    currentStreak,
    maxStreak,
    fastModules,
    modulesCompleted: completions.length,
    projects,
    perfectMonths,
    courses,
    assignmentsReviewed: subs?.reviewed ?? 0,
    assignmentsSubmitted: subs?.total ?? 0,
    xp,
    level,
  };
}

function conditionMet(type: string, value: number, s: StudentStats): boolean {
  switch (type) {
    case "ATTENDANCE_COUNT":
      return s.attended >= value;
    case "ATTENDANCE_STREAK":
      return s.maxStreak >= value;
    case "FAST_MODULES":
      return s.fastModules >= value;
    case "PROJECT_COUNT":
      return s.projects >= value;
    case "PERFECT_MONTH":
      return s.perfectMonths >= value;
    case "COURSE_COUNT":
      return s.courses >= value;
    case "XP_TOTAL":
      return s.xp >= value;
    case "ASSIGNMENT_REVIEWED":
      return s.assignmentsReviewed >= value;
    case "LEVEL_REACHED":
      return s.level >= value;
    default:
      return false;
  }
}

/**
 * Evaluates all active achievements for a student and awards newly earned ones.
 * Idempotent: student_achievements has UNIQUE(student_id, achievement_id).
 * Returns the list of newly awarded achievements.
 */
export function evaluateAchievements(
  studentId: number,
  orgId: number,
): { id: number; code: string; name: string; icon: string; rarity: string; xpReward: number }[] {
  const student = get<{ id: number; user_id: number }>("SELECT id, user_id FROM students WHERE id = ?", studentId);
  if (!student) return [];
  const parentUsers = all<{ user_id: number }>(
    `SELECT p.user_id FROM parent_student_relations r JOIN parents p ON p.id = r.parent_id WHERE r.student_id = ?`,
    studentId,
  ).map((r) => r.user_id);

  const awarded: { id: number; code: string; name: string; icon: string; rarity: string; xpReward: number }[] = [];
  for (let pass = 0; pass < 3; pass++) {
    const stats = getStudentStats(studentId, orgId);
    const candidates = all<AchievementRow>(
      `SELECT a.* FROM achievements a
       WHERE a.org_id = ? AND a.is_active = 1
         AND NOT EXISTS (SELECT 1 FROM student_achievements sa WHERE sa.achievement_id = a.id AND sa.student_id = ?)`,
      orgId,
      studentId,
    );
    let newThisPass = 0;
    for (const a of candidates) {
      if (!conditionMet(a.condition_type, a.condition_value, stats)) continue;
      const ins = run(
        "INSERT OR IGNORE INTO student_achievements (student_id, achievement_id) VALUES (?, ?)",
        studentId,
        a.id,
      );
      if (ins.changes === 0) continue;
      newThisPass++;
      awarded.push({ id: a.id, code: a.code, name: a.name, icon: a.icon, rarity: a.rarity, xpReward: a.xp_reward });
      if (a.xp_reward > 0) {
        awardXp({
          orgId,
          userId: student.user_id,
          amount: a.xp_reward,
          reason: `Достижение «${a.name}»`,
          sourceType: "achievement",
          sourceId: String(a.id),
          _skipAchievements: true,
        });
      }
      notifyUser({
        orgId,
        userId: student.user_id,
        type: "ACHIEVEMENT",
        title: `Достижение получено: ${a.name}`,
        body: `${a.description}${a.xp_reward > 0 ? ` (+${a.xp_reward} XP)` : ""}`,
        dedupeKey: `achievement:${studentId}:${a.id}`,
      });
      for (const p of parentUsers) {
        notifyUser({
          orgId,
          userId: p,
          type: "ACHIEVEMENT_PARENT",
          title: `Новое достижение: ${a.name}`,
          body: `Ваш ребёнок получил достижение «${a.name}». ${a.description}`,
          dedupeKey: `achievement-parent:${studentId}:${a.id}:${p}`,
        });
      }
    }
    if (newThisPass === 0) break;
  }
  return awarded;
}

export function inferAchievementCategory(conditionType: string, explicit?: string | null): "attendance" | "learning" | "projects" | "progress" {
  if (explicit === "attendance" || explicit === "learning" || explicit === "projects" || explicit === "progress") return explicit;
  if (conditionType === "ATTENDANCE_COUNT" || conditionType === "ATTENDANCE_STREAK" || conditionType === "PERFECT_MONTH") return "attendance";
  if (conditionType === "PROJECT_COUNT") return "projects";
  if (conditionType === "XP_TOTAL" || conditionType === "LEVEL_REACHED") return "progress";
  return "learning";
}

export function achievementProgress(studentId: number, orgId: number): Record<number, { current: number; target: number; percent: number; category: string }> {
  const stats = getStudentStats(studentId, orgId);
  const rows = all<{ id: number; condition_type: string; condition_value: number; category?: string | null }>(
    "SELECT id, condition_type, condition_value, category FROM achievements WHERE org_id = ?",
    orgId,
  );
  const out: Record<number, { current: number; target: number; percent: number; category: string }> = {};
  for (const r of rows) {
    let current = 0;
    switch (r.condition_type) {
      case "ATTENDANCE_COUNT": current = stats.attended; break;
      case "ATTENDANCE_STREAK": current = stats.maxStreak; break;
      case "FAST_MODULES": current = stats.fastModules; break;
      case "PROJECT_COUNT": current = stats.projects; break;
      case "PERFECT_MONTH": current = stats.perfectMonths; break;
      case "COURSE_COUNT": current = stats.courses; break;
      case "XP_TOTAL": current = stats.xp; break;
      case "ASSIGNMENT_REVIEWED": current = stats.assignmentsReviewed; break;
      case "LEVEL_REACHED": current = stats.level; break;
    }
    const target = Math.max(1, r.condition_value);
    out[r.id] = {
      current,
      target,
      percent: Math.min(100, Math.round((current / target) * 100)),
      category: inferAchievementCategory(r.condition_type, r.category),
    };
  }
  return out;
}

export function studentAchievements(studentId: number) {
  return all<{
    id: number;
    awarded_at: string;
    achievement_id: number;
    code: string;
    name: string;
    description: string;
    icon: string;
    rarity: string;
    category: string;
    xp_reward: number;
  }>(
    `SELECT sa.id, sa.awarded_at, a.id AS achievement_id, a.code, a.name, a.description, a.icon, a.rarity, a.category, a.xp_reward
     FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id
     WHERE sa.student_id = ? ORDER BY sa.awarded_at DESC`,
    studentId,
  );
}

// ── Leaderboards ──────────────────────────────────────────────────────────────

export interface LeaderboardRow {
  rank: number;
  studentId: number;
  userId: number;
  name: string;
  avatarColor: string | null;
  xp: number;
  level: number;
  levelName: string;
}

export function leaderboard(opts: {
  orgId: number;
  scope: "center" | "group" | "course";
  scopeId?: number;
  limit?: number;
}): { enabled: boolean; rows: LeaderboardRow[] } {
  const settings = getOrgSettings(opts.orgId);
  if (!settings.gamification.leaderboardEnabled) return { enabled: false, rows: [] };
  ensureLevels(opts.orgId);
  const levels = getLevels(opts.orgId);
  const limit = Math.min(opts.limit ?? settings.gamification.leaderboardSize ?? 10, 100);

  let studentFilter = "";
  const params: (number | string)[] = [opts.orgId];
  if (opts.scope === "group" && opts.scopeId) {
    studentFilter = "AND s.id IN (SELECT student_id FROM group_members WHERE group_id = ?)";
    params.push(opts.scopeId);
  } else if (opts.scope === "course" && opts.scopeId) {
    studentFilter =
      "AND s.id IN (SELECT gm.student_id FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE g.course_id = ?)";
    params.push(opts.scopeId);
  }
  params.push(limit);

  const raw = all<{ student_id: number; user_id: number; full_name: string; avatar_color: string | null; xp: number }>(
    `SELECT s.id AS student_id, u.id AS user_id, u.full_name, u.avatar_color,
            COALESCE((SELECT SUM(x.amount) FROM xp_transactions x
                      WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.compensates_id IS NULL), 0) AS xp
     FROM students s JOIN users u ON u.id = s.user_id
     WHERE s.org_id = ? AND u.is_active = 1 ${studentFilter}
     ORDER BY xp DESC, u.full_name ASC LIMIT ?`,
    ...params,
  );

  const rows: LeaderboardRow[] = raw.map((r, i) => {
    const xp = Number(r.xp);
    let lv = levels[0] ?? { level: 1, name: "Новичок", xp_required: 0 };
    for (const l of levels) if (xp >= l.xp_required) lv = l;
    return {
      rank: i + 1,
      studentId: r.student_id,
      userId: r.user_id,
      name: r.full_name,
      avatarColor: r.avatar_color,
      xp,
      level: lv.level,
      levelName: lv.name,
    };
  });
  return { enabled: true, rows };
}
