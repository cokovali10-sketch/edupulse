import { route } from "@/lib/api";
import { all } from "@/lib/db";
import { childrenOfParent, isAdmin, studentGroupIds, studentOf, teacherGroupIds, teacherOf } from "@/lib/access";
import { roleHasPermission } from "@/lib/rbac";

const PAGES = [
  { href: "/dashboard", title: "Дашборд", keywords: "обзор главная статистика kpi" },
  { href: "/knowledge-map", title: "Карта знаний (Knowledge Map)", keywords: "темы прогресс рекомендации маршрут обучение" },
  { href: "/academy", title: "Live Academy", keywords: "турниры челленджи события соревнования" },
  { href: "/schedule", title: "Расписание (Smart Calendar)", keywords: "календарь уроки занятия время" },
  { href: "/attendance", title: "Журнал посещаемости", keywords: "посещаемость пропуски отметки" },
  { href: "/assignments", title: "Задания и проверка", keywords: "домашние работы дедлайн оценка" },
  { href: "/courses", title: "Курсы и модули", keywords: "программа обучение уроки" },
  { href: "/groups", title: "Группы", keywords: "классы состав вместимость" },
  { href: "/students", title: "Ученики", keywords: "профили студенты" },
  { href: "/teachers", title: "Преподаватели", keywords: "нагрузка учителя" },
  { href: "/portfolio", title: "Портфолио", keywords: "проекты модерация" },
  { href: "/achievements", title: "Достижения", keywords: "награды бейджи редкость" },
  { href: "/leaderboard", title: "Рейтинг (Leaderboard)", keywords: "xp топ лидеры" },
  { href: "/reports", title: "Отчёты и аналитика", keywords: "графики экспорт csv xlsx" },
  { href: "/ai", title: "AI-помощник", keywords: "ассистент чат рекомендации" },
  { href: "/telegram", title: "Telegram-бот", keywords: "привязка уведомления бот" },
  { href: "/settings", title: "Настройки центра", keywords: "rbac права уровни филиалы" },
  { href: "/profile", title: "Профиль", keywords: "аккаунт пароль тема" },
];

export const GET = route({}, async (req, { user, orgId }) => {
  const qRaw = new URL(req.url).searchParams.get("q") || "";
  const q = qRaw.trim();
  const like = `%${q}%`;
  const has = (p: string) => roleHasPermission(user.role, p);

  const pages = PAGES.filter((p) => {
    if (!q) return true;
    return p.title.toLowerCase().includes(q.toLowerCase()) || p.keywords.toLowerCase().includes(q.toLowerCase());
  }).slice(0, 6);

  if (q.length < 2) {
    return { query: q, pages, students: [], teachers: [], courses: [], groups: [], assignments: [], notifications: [] };
  }

  const admin = isAdmin(user);
  const tRow = user.role === "TEACHER" ? teacherOf(user.id) : undefined;
  const sRow = user.role === "STUDENT" ? studentOf(user.id) : undefined;
  const tGroups = tRow ? teacherGroupIds(tRow.id) : [];
  const sGroups = sRow ? studentGroupIds(sRow.id) : [];
  const children = user.role === "PARENT" ? childrenOfParent(user.id) : [];

  let students: { id: number; name: string; email: string }[] = [];
  if (has("students.view")) {
    if (admin && orgId) {
      students = all<{ id: number; name: string; email: string }>(
        `SELECT s.id, u.full_name AS name, u.email
         FROM students s JOIN users u ON u.id = s.user_id
         WHERE s.org_id = ? AND (u.full_name LIKE ? OR u.email LIKE ?)
         ORDER BY u.full_name LIMIT 6`,
        orgId,
        like,
        like,
      );
    } else if (tRow && tGroups.length > 0) {
      const ph = tGroups.map(() => "?").join(",");
      students = all<{ id: number; name: string; email: string }>(
        `SELECT DISTINCT s.id, u.full_name AS name, u.email
         FROM students s JOIN users u ON u.id = s.user_id
         JOIN group_members gm ON gm.student_id = s.id
         WHERE gm.group_id IN (${ph}) AND (u.full_name LIKE ? OR u.email LIKE ?)
         ORDER BY u.full_name LIMIT 6`,
        ...tGroups,
        like,
        like,
      );
    } else if (children.length > 0) {
      students = children
        .filter((c) => (c.full_name || "").toLowerCase().includes(q.toLowerCase()))
        .map((c) => ({ id: c.id, name: c.full_name || "", email: c.email || "" }))
        .slice(0, 6);
    }
  }

  let teachers: { id: number; name: string; specialization: string | null }[] = [];
  if (has("teachers.view") && orgId) {
    teachers = all<{ id: number; name: string; specialization: string | null }>(
      `SELECT t.id, u.full_name AS name, t.specialization
       FROM teachers t JOIN users u ON u.id = t.user_id
       WHERE t.org_id = ? AND (u.full_name LIKE ? OR COALESCE(t.specialization,'') LIKE ?)
       ORDER BY u.full_name LIMIT 5`,
      orgId,
      like,
      like,
    );
  }

  let courses: { id: number; title: string; level: string }[] = [];
  if (has("courses.view") && orgId) {
    courses = all<{ id: number; title: string; level: string }>(
      `SELECT id, title, level FROM courses
       WHERE org_id = ? ${admin ? "" : "AND is_published = 1"} AND title LIKE ?
       ORDER BY title LIMIT 6`,
      orgId,
      like,
    );
  }

  let groups: { id: number; name: string; course: string | null }[] = [];
  if (has("groups.view") && orgId) {
    const allowedIds = admin ? null : tRow ? tGroups : sRow ? sGroups : [];
    if (allowedIds === null) {
      groups = all<{ id: number; name: string; course: string | null }>(
        `SELECT g.id, g.name, c.title AS course FROM groups g LEFT JOIN courses c ON c.id = g.course_id
         WHERE g.org_id = ? AND g.is_active = 1 AND (g.name LIKE ? OR COALESCE(c.title,'') LIKE ?)
         ORDER BY g.name LIMIT 6`,
        orgId,
        like,
        like,
      );
    } else if (allowedIds.length > 0) {
      const ph = allowedIds.map(() => "?").join(",");
      groups = all<{ id: number; name: string; course: string | null }>(
        `SELECT g.id, g.name, c.title AS course FROM groups g LEFT JOIN courses c ON c.id = g.course_id
         WHERE g.id IN (${ph}) AND g.is_active = 1 AND (g.name LIKE ? OR COALESCE(c.title,'') LIKE ?)
         ORDER BY g.name LIMIT 6`,
        ...allowedIds,
        like,
        like,
      );
    }
  }

  let assignments: { id: number; title: string; group_name: string }[] = [];
  if (has("assignments.view") && orgId) {
    const allowedIds = admin ? null : tRow ? tGroups : sRow ? sGroups : [];
    if (allowedIds === null) {
      assignments = all<{ id: number; title: string; group_name: string }>(
        `SELECT a.id, a.title, g.name AS group_name FROM assignments a JOIN groups g ON g.id = a.group_id
         WHERE a.org_id = ? AND a.title LIKE ? ORDER BY a.id DESC LIMIT 6`,
        orgId,
        like,
      );
    } else if (allowedIds.length > 0) {
      const ph = allowedIds.map(() => "?").join(",");
      assignments = all<{ id: number; title: string; group_name: string }>(
        `SELECT a.id, a.title, g.name AS group_name FROM assignments a JOIN groups g ON g.id = a.group_id
         WHERE a.group_id IN (${ph}) AND a.title LIKE ? ORDER BY a.id DESC LIMIT 6`,
        ...allowedIds,
        like,
      );
    }
  }

  let notifications: { id: number; title: string; created_at: string }[] = [];
  if (has("notifications.view")) {
    notifications = all<{ id: number; title: string; created_at: string }>(
      `SELECT id, title, created_at FROM notifications
       WHERE user_id = ? AND channel = 'IN_APP' AND (title LIKE ? OR COALESCE(body,'') LIKE ?)
       ORDER BY created_at DESC LIMIT 5`,
      user.id,
      like,
      like,
    );
  }

  return { query: q, pages, students, teachers, courses, groups, assignments, notifications };
});
