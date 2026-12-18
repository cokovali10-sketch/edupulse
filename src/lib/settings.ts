import { get, run, parseJson, getDb } from "./db";

export interface OrgSettings {
  center: {
    rules: string;
    about: string;
  };
  gamification: {
    leaderboardEnabled: boolean;
    publicLeaderboard: boolean;
    leaderboardSize: number;
    attendanceXp: { PRESENT: number; LATE: number; ABSENT: number; EXCUSED: number };
    assignmentXp: number;
    moduleXp: number;
    projectXp: number;
    levelFormula: { base: number; step: number; growth: number };
  };
  notifications: {
    absenceAlerts: boolean;
    achievementAlerts: boolean;
    scheduleChanges: boolean;
    assignmentAlerts: boolean;
    frequency: "instant" | "daily" | "weekly";
  };
  telegram: {
    enabled: boolean;
    notifyAbsences: boolean;
    notifyAchievements: boolean;
    notifySchedule: boolean;
    notifyAssignments: boolean;
  };
  ai: {
    enabled: boolean;
    provider: string | null;
    model: string | null;
    note: string;
  };
}

export const DEFAULT_SETTINGS: OrgSettings = {
  center: {
    rules:
      "1. Посещайте занятия вовремя: опоздание более 10 минут фиксируется как LATE.\n" +
      "2. Уважайте преподавателей и однокурсников.\n" +
      "3. Домашние задания сдаются до дедлайна; после дедлайна задание можно сдать, но XP начисляется по усмотрению преподавателя.\n" +
      "4. За пропуск без уважительной причины родитель получает уведомление.\n" +
      "5. Используйте только собственные работы; плагиат не оценивается.\n" +
      "6. Прогресс измеряется в XP, уровнях и достижениях.",
    about: "Образовательный центр: курсы программирования, дизайна и инженерии для школьников и взрослых.",
  },
  gamification: {
    leaderboardEnabled: true,
    publicLeaderboard: true,
    leaderboardSize: 10,
    attendanceXp: { PRESENT: 10, LATE: 5, ABSENT: 0, EXCUSED: 0 },
    assignmentXp: 20,
    moduleXp: 50,
    projectXp: 30,
    levelFormula: { base: 100, step: 50, growth: 1.25 },
  },
  notifications: {
    absenceAlerts: true,
    achievementAlerts: true,
    scheduleChanges: true,
    assignmentAlerts: true,
    frequency: "instant",
  },
  telegram: {
    enabled: true,
    notifyAbsences: true,
    notifyAchievements: true,
    notifySchedule: true,
    notifyAssignments: true,
  },
  ai: {
    enabled: true,
    provider: null,
    model: null,
    note: "",
  },
};

export const DEFAULT_LEVELS: { level: number; name: string; xp_required: number }[] = [
  { level: 1, name: "Новичок", xp_required: 0 },
  { level: 2, name: "Исследователь", xp_required: 100 },
  { level: 3, name: "Ученик", xp_required: 250 },
  { level: 4, name: "Практик", xp_required: 450 },
  { level: 5, name: "Творец", xp_required: 700 },
  { level: 6, name: "Эксперт", xp_required: 1000 },
  { level: 7, name: "Мастер", xp_required: 1400 },
  { level: 8, name: "Архитектор", xp_required: 1900 },
  { level: 9, name: "Наставник", xp_required: 2500 },
  { level: 10, name: "Легенда", xp_required: 3200 },
];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Recursively merges stored settings over defaults (arrays are replaced wholesale). */
function merge<T>(base: T, patch: unknown): T {
  if (!isObj(base) || !isObj(patch)) return (patch === undefined ? base : (patch as T));
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch)) {
    const b = (base as Record<string, unknown>)[key];
    const p = patch[key];
    out[key] = isObj(b) && isObj(p) ? merge(b, p) : p === undefined ? b : p;
  }
  return out as T;
}

export function getOrgSettings(orgId: number): OrgSettings {
  const row = get<{ settings: string }>("SELECT settings FROM organizations WHERE id = ?", orgId);
  const stored = parseJson<Record<string, unknown>>(row?.settings, {});
  return merge(DEFAULT_SETTINGS, stored);
}

export function saveOrgSettings(orgId: number, patch: unknown): OrgSettings {
  const current = getOrgSettings(orgId);
  const next = merge(current, patch);
  run("UPDATE organizations SET settings = ? WHERE id = ?", JSON.stringify(next), orgId);
  return next;
}

/** Generates level thresholds from a configurable formula (base + step*(n-1) growing by factor). */
export function computeLevelThresholds(count: number, f: { base: number; step: number; growth: number }) {
  const out: number[] = [0];
  let cur = 0;
  let delta = f.step || 50;
  for (let i = 2; i <= count; i++) {
    cur += delta;
    out.push(Math.round(cur));
    delta = delta * (f.growth || 1);
  }
  return out;
}

export function getLevels(orgId: number) {
  return getDb()
    .prepare("SELECT level, name, xp_required FROM levels WHERE org_id = ? ORDER BY level ASC")
    .all(orgId) as unknown as { level: number; name: string; xp_required: number }[];
}

export function ensureLevels(orgId: number) {
  const existing = get<{ c: number }>("SELECT COUNT(*) AS c FROM levels WHERE org_id = ?", orgId);
  if ((existing?.c ?? 0) > 0) return;
  for (const l of DEFAULT_LEVELS) {
    run(
      "INSERT INTO levels (org_id, level, name, xp_required) VALUES (?, ?, ?, ?)",
      orgId,
      l.level,
      l.name,
      l.xp_required,
    );
  }
}
