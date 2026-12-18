import { all, run, get } from "./db";

export type Role = "SUPER_ADMIN" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export const ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "TEACHER", "STUDENT", "PARENT"];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Суперадминистратор",
  ADMIN: "Администратор",
  TEACHER: "Преподаватель",
  STUDENT: "Ученик",
  PARENT: "Родитель",
};

/** Master list of permission codes with human labels. */
export const PERMISSIONS: { code: string; label: string; group: string }[] = [
  { code: "dashboard.view", label: "Просмотр дашборда", group: "Общее" },
  { code: "students.view", label: "Просмотр учеников", group: "Ученики" },
  { code: "students.manage", label: "Создание и редактирование учеников", group: "Ученики" },
  { code: "teachers.view", label: "Просмотр преподавателей", group: "Преподаватели" },
  { code: "teachers.manage", label: "Управление преподавателями", group: "Преподаватели" },
  { code: "groups.view", label: "Просмотр групп", group: "Группы" },
  { code: "groups.manage", label: "Управление группами", group: "Группы" },
  { code: "courses.view", label: "Просмотр курсов", group: "Курсы" },
  { code: "courses.manage", label: "Управление курсами", group: "Курсы" },
  { code: "schedule.view", label: "Просмотр расписания", group: "Расписание" },
  { code: "schedule.manage", label: "Управление расписанием", group: "Расписание" },
  { code: "attendance.view", label: "Просмотр посещаемости", group: "Посещаемость" },
  { code: "attendance.mark", label: "Отметка посещаемости", group: "Посещаемость" },
  { code: "attendance.correct", label: "Исправление отметок посещаемости", group: "Посещаемость" },
  { code: "assignments.view", label: "Просмотр заданий", group: "Задания" },
  { code: "assignments.manage", label: "Создание заданий", group: "Задания" },
  { code: "assignments.submit", label: "Сдача заданий", group: "Задания" },
  { code: "assignments.review", label: "Проверка заданий", group: "Задания" },
  { code: "xp.view", label: "Просмотр XP и прогресса", group: "Геймификация" },
  { code: "xp.award", label: "Начисление XP", group: "Геймификация" },
  { code: "xp.adjust", label: "Корректировка и отмена XP", group: "Геймификация" },
  { code: "achievements.view", label: "Просмотр достижений", group: "Геймификация" },
  { code: "achievements.manage", label: "Управление достижениями", group: "Геймификация" },
  { code: "leaderboard.view", label: "Просмотр рейтингов", group: "Геймификация" },
  { code: "reports.view", label: "Просмотр отчётов", group: "Аналитика" },
  { code: "reports.export", label: "Экспорт отчётов", group: "Аналитика" },
  { code: "portfolio.manageOwn", label: "Управление своим портфолио", group: "Портфолио" },
  { code: "portfolio.viewAny", label: "Просмотр портфолио учеников", group: "Портфолио" },
  { code: "portfolio.moderate", label: "Модерация публикаций портфолио", group: "Портфолио" },
  { code: "settings.view", label: "Просмотр настроек", group: "Настройки" },
  { code: "settings.manage", label: "Управление настройками центра", group: "Настройки" },
  { code: "users.manage", label: "Управление пользователями и ролями", group: "Настройки" },
  { code: "audit.view", label: "Просмотр журнала аудита", group: "Настройки" },
  { code: "ai.use", label: "Использование AI-помощника", group: "AI" },
  { code: "telegram.link", label: "Привязка Telegram", group: "AI" },
  { code: "notifications.view", label: "Просмотр уведомлений", group: "Общее" },
];

export const ALL_PERMISSION_CODES = PERMISSIONS.map((p) => p.code);

/** Default permission matrix. Stored in DB on seed and can be tuned by an admin in Settings. */
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  SUPER_ADMIN: ALL_PERMISSION_CODES,
  ADMIN: ALL_PERMISSION_CODES,
  TEACHER: [
    "dashboard.view",
    "students.view",
    "groups.view",
    "courses.view",
    "schedule.view",
    "attendance.view",
    "attendance.mark",
    "assignments.view",
    "assignments.manage",
    "assignments.review",
    "xp.view",
    "xp.award",
    "achievements.view",
    "leaderboard.view",
    "reports.view",
    "reports.export",
    "portfolio.viewAny",
    "ai.use",
    "telegram.link",
    "notifications.view",
  ],
  STUDENT: [
    "dashboard.view",
    "groups.view",
    "courses.view",
    "schedule.view",
    "attendance.view",
    "assignments.view",
    "assignments.submit",
    "xp.view",
    "achievements.view",
    "leaderboard.view",
    "portfolio.manageOwn",
    "ai.use",
    "telegram.link",
    "notifications.view",
  ],
  PARENT: [
    "dashboard.view",
    "students.view",
    "groups.view",
    "courses.view",
    "schedule.view",
    "attendance.view",
    "assignments.view",
    "xp.view",
    "achievements.view",
    "portfolio.viewAny",
    "ai.use",
    "telegram.link",
    "notifications.view",
  ],
};

const cache = new Map<string, Set<string>>();

export function invalidateRbacCache() {
  cache.clear();
}

/** Returns the effective permission set for a role (DB overrides → defaults). SUPER_ADMIN always has all. */
export function rolePermissions(role: Role): Set<string> {
  if (role === "SUPER_ADMIN") return new Set(ALL_PERMISSION_CODES);
  const hit = cache.get(role);
  if (hit) return hit;
  let codes: string[] = [];
  try {
    const rows = all<{ code: string }>(
      `SELECT p.code AS code FROM role_permissions rp
       JOIN roles r ON r.id = rp.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE r.name = ?`,
      role,
    );
    codes = rows.map((r) => r.code);
    if (codes.length === 0) codes = DEFAULT_ROLE_PERMISSIONS[role];
  } catch {
    codes = DEFAULT_ROLE_PERMISSIONS[role];
  }
  const set = new Set(codes);
  cache.set(role, set);
  return set;
}

export function roleHasPermission(role: Role, permission: string): boolean {
  if (role === "SUPER_ADMIN") return true;
  return rolePermissions(role).has(permission);
}

/** Persists the full RBAC matrix (roles, permissions, role_permissions). */
export function seedRbac() {
  for (const role of ROLES) {
    run(
      "INSERT INTO roles (name, label) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET label = excluded.label",
      role,
      ROLE_LABELS[role],
    );
  }
  for (const p of PERMISSIONS) {
    run(
      "INSERT INTO permissions (code, description, group_name) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET description = excluded.description, group_name = excluded.group_name",
      p.code,
      p.label,
      p.group,
    );
  }
  for (const role of ROLES) {
    const roleRow = get<{ id: number }>("SELECT id FROM roles WHERE name = ?", role);
    if (!roleRow) continue;
    const existing = get<{ c: number }>(
      "SELECT COUNT(*) AS c FROM role_permissions WHERE role_id = ?",
      roleRow.id,
    );
    // Only seed defaults when the role has no customised matrix yet.
    if ((existing?.c ?? 0) > 0) continue;
    for (const code of DEFAULT_ROLE_PERMISSIONS[role]) {
      const perm = get<{ id: number }>("SELECT id FROM permissions WHERE code = ?", code);
      if (perm) run("INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)", roleRow.id, perm.id);
    }
  }
  invalidateRbacCache();
}
