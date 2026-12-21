import crypto from "node:crypto";
import { all, get, run } from "./db";
import { roleHasPermission, ROLE_LABELS, type Role } from "./rbac";
import { executeTool } from "./ai/tools";
import { runAssistant } from "./ai/assistant";
import { sendTelegramMessage, tgCall } from "./telegram-api";
import { getOrgSettings } from "./settings";
import type { SessionUser } from "./auth";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateLinkCode(userId: number): { code: string; expiresAt: string } {
  const code = Array.from(crypto.randomBytes(8))
    .map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length])
    .join("");
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  run("DELETE FROM telegram_link_codes WHERE user_id = ? AND used_at IS NULL", userId);
  run("INSERT INTO telegram_link_codes (user_id, code, expires_at) VALUES (?, ?, ?)", userId, code, expiresAt);
  return { code, expiresAt };
}

export function consumeLinkCode(rawCode: string, chatId: string, username?: string | null): { ok: boolean; message: string; userId?: number } {
  const code = rawCode.trim().toUpperCase().replace(/^LINK[_-]?/, "");
  const row = get<{ id: number; user_id: number; expires_at: string; used_at: string | null }>(
    "SELECT id, user_id, expires_at, used_at FROM telegram_link_codes WHERE code = ?",
    code,
  );
  if (!row) return { ok: false, message: "Код не найден. Сгенерируйте новый код в личном кабинете EduPulse." };
  if (row.used_at) return { ok: false, message: "Этот код уже использован. Сгенерируйте новый код в личном кабинете." };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, message: "Срок действия кода истёк. Сгенерируйте новый код в личном кабинете." };
  const user = get<{ id: number; is_active: number; full_name: string }>("SELECT id, is_active, full_name FROM users WHERE id = ?", row.user_id);
  if (!user || !user.is_active) return { ok: false, message: "Аккаунт недоступен." };
  const existing = get<{ user_id: number }>("SELECT user_id FROM telegram_accounts WHERE chat_id = ?", chatId);
  if (existing && existing.user_id !== row.user_id) {
    return { ok: false, message: "Этот Telegram уже привязан к другому аккаунту. Отвяжите его сначала в кабинете." };
  }
  run(
    `INSERT INTO telegram_accounts (user_id, chat_id, username, is_active) VALUES (?, ?, ?, 1)
     ON CONFLICT(user_id) DO UPDATE SET chat_id = excluded.chat_id, username = excluded.username, is_active = 1`,
    row.user_id,
    chatId,
    username ?? null,
  );
  run("UPDATE telegram_link_codes SET used_at = ? WHERE id = ?", new Date().toISOString(), row.id);
  return { ok: true, message: `Готово! Telegram привязан к аккаунту ${user.full_name}.`, userId: row.user_id };
}

export function botSessionUser(userId: number): SessionUser | null {
  const u = get<{
    id: number;
    org_id: number | null;
    branch_id: number | null;
    email: string;
    full_name: string;
    role: Role;
    avatar_color: string | null;
    is_active: number;
    is_demo: number | null;
  }>(
    `SELECT u.id, u.org_id, u.branch_id, u.email, u.full_name, u.role, u.avatar_color, u.is_active, o.is_demo
     FROM users u LEFT JOIN organizations o ON o.id = u.org_id WHERE u.id = ?`,
    userId,
  );
  if (!u || !u.is_active) return null;
  return { id: u.id, orgId: u.org_id, branchId: u.branch_id, role: u.role, name: u.full_name, email: u.email, avatarColor: u.avatar_color, isDemo: Boolean(u.is_demo) };
}

function linkedUserId(chatId: string): number | null {
  return get<{ user_id: number }>("SELECT user_id FROM telegram_accounts WHERE chat_id = ? AND is_active = 1", chatId)?.user_id ?? null;
}

// ── Formatting helpers ────────────────────────────────────────────────────────

function fmtWhen(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function tzOf(orgId: number): string {
  return get<{ timezone: string }>("SELECT timezone FROM organizations WHERE id = ?", orgId)?.timezone || "UTC";
}

function menuFor(role: Role): string[][] {
  switch (role) {
    case "STUDENT":
      return [["👤 Мой профиль", "📅 Расписание"], ["⭐ Мой XP", "🏆 Достижения"], ["📝 Мои задания", "📚 Мои курсы"], ["🤖 AI-помощник"]];
    case "PARENT":
      return [["👨‍👩‍👧 Мои дети", "📊 Посещаемость"], ["📈 Прогресс", "📅 Расписание"], ["🔔 Уведомления", "📚 Курсы"], ["🤖 AI-помощник"]];
    case "TEACHER":
      return [["👥 Мои группы", "📅 Сегодняшние занятия"], ["✅ Посещаемость", "📝 Задания"], ["🗓 Расписание", "🤖 AI-помощник"]];
    default:
      return [["📊 Сводка", "📅 Расписание"], ["👥 Группы", "📚 Курсы"], ["🤖 AI-помощник"]];
  }
}

const HELP_TEXT =
  "Команды:\n/start — меню\n/menu — показать меню\n/link КОД — привязать аккаунт\n/status — статус привязки\n/unlink — отвязать Telegram\n\nМожно просто написать вопрос, например: «Какое у меня расписание?» или «Сколько у меня XP?» — ответит AI-помощник на основе данных платформы.";

export async function roleAnswer(user: SessionUser, text: string): Promise<string> {
  const raw = text.trim();
  const t = raw.toLowerCase().replace(/ё/g, "е");
  const tz = tzOf(user.orgId ?? 0);
  const tool = async (name: string, args: Record<string, unknown> = {}) => {
    const r = await executeTool(user, name, args);
    return r;
  };

  // "Мои дети" — parent
  if (t.includes("мои дети")) {
    const r = await tool("get_student_profile");
    if (r.ok) return `👨‍👩‍👧 Ваши дети:\n• ${(r.data as { fullName: string; grade: string | null }).fullName}${(r.data as { grade: string | null }).grade ? `, ${(r.data as { grade: string | null }).grade}` : ""}`;
    return "Чтобы увидеть всех детей, откройте раздел «Дети» в веб-кабинете родителя. В Telegram профиль показывается для одного ребёнка; если детей несколько, спросите AI: «покажи прогресс ребёнка <ID>».";
  }

  if (t.includes("профиль")) {
    const r = await tool("get_student_profile");
    if (!r.ok) return `Не удалось получить профиль: ${r.error}`;
    const d = r.data as { fullName: string; center: string; level: number; levelName: string; xp: number; groups: { name: string }[] };
    return `👤 ${d.fullName}\nЦентр: ${d.center}\nУровень: ${d.level} «${d.levelName}» · ${d.xp} XP\nГруппы: ${d.groups.map((g) => g.name).join(", ") || "—"}`;
  }

  if (t.includes("мой xp") || t.includes("прогресс")) {
    const r = await tool("get_student_progress");
    if (!r.ok) return `Не удалось получить прогресс: ${r.error}`;
    const d = r.data as { studentName: string; level: number; levelName: string; xp: number; xpToNextLevel: number; progressPercent: number; attendance: { attendanceRatePercent: number; absent: number; currentStreak: number }; modulesCompleted: number; assignments: { submitted: number; total: number }; achievements: { name: string }[] };
    return `📈 Прогресс: ${d.studentName}\nУровень ${d.level} «${d.levelName}» — ${d.xp} XP (до следующего ${d.xpToNextLevel} XP, ${d.progressPercent}%)\nПосещаемость: ${d.attendance.attendanceRatePercent}% · пропусков: ${d.attendance.absent} · серия: ${d.attendance.currentStreak}\nМодулей завершено: ${d.modulesCompleted}\nЗадания: ${d.assignments.submitted}/${d.assignments.total} сдано\nДостижения: ${d.achievements.map((a) => a.name).join(", ") || "пока нет"}`;
  }

  if (t.includes("достижен")) {
    const r = await tool("get_achievements");
    if (!r.ok) return `Не удалось получить достижения: ${r.error}`;
    const d = r.data as { earned: { name: string; awardedAt: string }[] | null };
    if (!d.earned || d.earned.length === 0) return "🏆 Полученных достижений пока нет. Продолжайте учиться — первые награды уже близко!";
    return `🏆 Достижения:\n${d.earned.map((a) => `• ${a.name} — ${a.awardedAt}`).join("\n")}`;
  }

  if (t.includes("задани")) {
    const r = await tool("get_assignments");
    if (!r.ok) return `Не удалось получить задания: ${r.error}`;
    const rows = r.data as { title: string; dueAt: string | null; group?: string; submitted?: boolean; overdue?: boolean; submissions?: number; xpReward?: number }[];
    if (!rows.length) return "📝 Заданий нет.";
    return `📝 Задания (${rows.length}):\n${rows.slice(0, 8).map((a) => {
      if (typeof a.submitted === "boolean") return `• ${a.title} — до ${a.dueAt ?? "—"} — ${a.overdue ? "просрочено" : a.submitted ? "сдано" : "не сдано"}`;
      return `• ${a.title} (${a.group ?? ""}) — до ${a.dueAt ?? "—"} · сдач: ${a.submissions ?? 0}`;
    }).join("\n")}`;
  }

  if (t.includes("посещаемост")) {
    const r = await tool("get_attendance", { limit: 8 });
    if (!r.ok) return `Не удалось получить посещаемость: ${r.error}`;
    const rows = r.data as { date: string; group: string; statusLabel: string; studentName?: string }[];
    if (!rows.length) return "Записей о посещаемости нет.";
    return `📊 Последние отметки:\n${rows.map((x) => `• ${x.date} — ${x.group}: ${x.statusLabel}${user.role === "PARENT" ? ` (${x.studentName})` : ""}`).join("\n")}`;
  }

  if (t.includes("мои группы") || t.includes("группы")) {
    const r = await tool("get_group_information");
    if (!r.ok) return `Не удалось получить группы: ${r.error}`;
    const d = r.data as { groups?: { name: string; course: string | null; teacher: string | null; members: number }[]; name?: string; course?: string | null; membersCount?: number; capacity?: number; members?: { name: string }[] };
    if (d.groups) return `👥 Группы:\n${d.groups.map((g) => `• ${g.name} — ${g.course ?? "—"} · учеников: ${g.members}${g.teacher ? ` · ${g.teacher}` : ""}`).join("\n") || "нет"}`;
    return `👥 ${d.name}\nКурс: ${d.course ?? "—"}\nУчеников: ${d.membersCount}/${d.capacity}\nСостав: ${(d.members ?? []).map((m) => m.name).join(", ") || "—"}`;
  }

  if (t.includes("сегодняшние занятия") || t.includes("сегодня") || t.includes("расписание")) {
    const args: Record<string, unknown> = {};
    if (t.includes("сегодня")) {
      args.from = new Date().toISOString();
      args.to = new Date(Date.now() + 6 * 3600_000).toISOString();
    }
    const r = await tool("get_schedule", args);
    if (!r.ok) return `Не удалось получить расписание: ${r.error}`;
    const d = r.data as { classes: { startsAt: string; title: string; group: string; room: string | null; status: string }[] };
    if (!d.classes.length) return "📅 Занятий не найдено.";
    return `📅 Расписание (${tz}):\n${d.classes.map((c) => `• ${c.startsAt} — ${c.title} · ${c.group}${c.room ? ` · каб. ${c.room}` : ""} — ${c.status}`).join("\n")}`;
  }

  if (t.includes("курсы")) {
    const r = await tool("get_course_information");
    if (!r.ok) return `Не удалось получить курсы: ${r.error}`;
    const d = r.data as { courses?: { id: number; title: string; level: string; modules: number }[] };
    return `📚 Курсы центра:\n${(d.courses ?? []).map((c) => `• #${c.id} ${c.title} (${c.level}, модулей: ${c.modules})`).join("\n") || "нет"}`;
  }

  if (t.includes("уведомления")) {
    const rows = all<{ title: string; body: string | null; created_at: string }>(
      "SELECT title, body, created_at FROM notifications WHERE user_id = ? AND channel = 'IN_APP' ORDER BY id DESC LIMIT 6",
      user.id,
    );
    return rows.length ? `🔔 Последние уведомления:\n${rows.map((n) => `• ${n.title}${n.body ? ` — ${n.body}` : ""}`).join("\n")}` : "🔔 Уведомлений нет.";
  }

  if (t.includes("сводка") && (user.role === "ADMIN" || user.role === "SUPER_ADMIN")) {
    const orgId = user.orgId ?? 0;
    const s = get<{ c: number }>("SELECT COUNT(*) AS c FROM students WHERE org_id = ?", orgId)?.c ?? 0;
    const g = get<{ c: number }>("SELECT COUNT(*) AS c FROM groups WHERE org_id = ? AND is_active = 1", orgId)?.c ?? 0;
    const t2 = get<{ c: number }>("SELECT COUNT(*) AS c FROM teachers WHERE org_id = ?", orgId)?.c ?? 0;
    const absent = get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.org_id = ? AND a.status = 'ABSENT' AND s.starts_at >= ?`,
      orgId,
      new Date(Date.now() - 7 * 86400_000).toISOString(),
    )?.c ?? 0;
    return `📊 Сводка центра:\nУчеников: ${s}\nГрупп: ${g}\nПреподавателей: ${t2}\nПропусков за 7 дней: ${absent}`;
  }

  // Fallback: full AI assistant (grounded or LLM, same permission-checked tools).
  try {
    const res = await runAssistant(user, { message: raw });
    return res.reply;
  } catch (e) {
    return `Не удалось обработать запрос: ${e instanceof Error ? e.message : "ошибка"}`;
  }
}

async function handleMessage(chatId: string, text: string, username?: string | null, firstName?: string) {
  const trimmed = text.trim();
  const send = (msg: string, withMenu = false, role?: Role) =>
    sendTelegramMessage(chatId, msg, withMenu && role ? { reply_markup: { keyboard: menuFor(role).map((row) => row.map((b) => ({ text: b }))), resize_keyboard: true } } : {});

  // Deep link: /start link_<CODE>
  if (/^\/start(\s|$)/.test(trimmed)) {
    const payload = trimmed.split(/\s+/)[1] || "";
    if (payload) {
      const res = consumeLinkCode(payload, chatId, username);
      if (!res.ok) return send(`❌ ${res.message}`);
      const u = res.userId ? botSessionUser(res.userId) : null;
      if (!u) return send("Аккаунт недоступен.");
      return send(`✅ ${res.message}\nВаша роль: ${ROLE_LABELS[u.role]}.\n\n${HELP_TEXT}`, true, u.role);
    }
    const uid = linkedUserId(chatId);
    if (uid) {
      const u = botSessionUser(uid);
      if (u) return send(`С возвращением, ${firstName || u.name}! 👋\nВыберите раздел в меню или задайте вопрос AI-помощнику.\n\n${HELP_TEXT}`, true, u.role);
    }
    return send("👋 Здравствуйте! Это бот EduPulse.\n\nЧтобы привязать аккаунт:\n1. Войдите на сайт платформы.\n2. Откройте раздел «Telegram».\n3. Нажмите «Создать код» и отправьте сюда код (или перейдите по ссылке).\n\nКод действует 15 минут.");
  }

  if (/^\/link(\s+|$)/i.test(trimmed)) {
    const payload = trimmed.split(/\s+/)[1] || "";
    if (!payload) return send("Укажите код привязки: /link ВАШ_КОД");
    const res = consumeLinkCode(payload, chatId, username);
    if (!res.ok) return send(`❌ ${res.message}`);
    const u = res.userId ? botSessionUser(res.userId) : null;
    if (!u) return send("Аккаунт недоступен.");
    return send(`✅ ${res.message}\nВаша роль: ${ROLE_LABELS[u.role]}.\n\n${HELP_TEXT}`, true, u.role);
  }

  if (trimmed === "/status") {
    const uid = linkedUserId(chatId);
    if (!uid) return send("🔒 Telegram пока не привязан к аккаунту EduPulse.");
    const u = botSessionUser(uid);
    if (!u) return send("Аккаунт деактивирован.");
    return send(`✅ Привязан аккаунт: ${u.name}\nРоль: ${ROLE_LABELS[u.role]}\nEmail: ${u.email}`, true, u.role);
  }

  if (trimmed === "/unlink" || trimmed.toLowerCase() === "отвязать") {
    const uid = linkedUserId(chatId);
    if (!uid) return send("Telegram ещё не привязан.");
    run("UPDATE telegram_accounts SET is_active = 0 WHERE chat_id = ?", chatId);
    return send("Telegram отвязан. Уведомления больше не будут приходить сюда.");
  }

  const uid = linkedUserId(chatId);
  if (!uid) {
    // Maybe the user simply sent the link code as a plain message.
    if (/^(link[_-])?[A-Za-z0-9]{8}$/.test(trimmed)) {
      const res = consumeLinkCode(trimmed, chatId, username);
      if (res.ok) {
        const u = res.userId ? botSessionUser(res.userId) : null;
        return send(`✅ ${res.message}\n\n${HELP_TEXT}`, true, u?.role);
      }
      return send(`❌ ${res.message}`);
    }
    if (trimmed === "/help") return send(HELP_TEXT);
    return send("🔒 Telegram ещё не привязан к аккаунту EduPulse.\nОткройте раздел «Telegram» в личном кабинете, создайте код и отправьте его сюда.");
  }
  const user = botSessionUser(uid);
  if (!user) return send("Аккаунт деактивирован. Обратитесь к администратору центра.");
  if (trimmed === "/menu" || trimmed === "/help") return send(`Меню EduPulse (${ROLE_LABELS[user.role]}):`, true, user.role);

  const allowed = roleHasPermission(user.role, "ai.use");
  if (!allowed) return send("Недостаточно прав для использования помощника.", true, user.role);

  await send("⏳ Секунду, смотрю данные платформы…");
  let answer: string;
  try {
    answer = await roleAnswer(user, trimmed);
  } catch (e) {
    console.error("[bot] answer error", e);
    answer = "Произошла ошибка при обработке запроса. Попробуйте позже.";
  }
  return send(answer.slice(0, 4000), true, user.role);
}

/** Processes one Telegram update exactly once (deduplicated by update_id). */
export async function handleTelegramUpdate(update: Record<string, unknown>): Promise<void> {
  const updateId = Number(update.update_id);
  if (!Number.isFinite(updateId)) return;
  const ins = run("INSERT OR IGNORE INTO telegram_updates (update_id) VALUES (?)", updateId);
  if (ins.changes === 0) return; // already processed
  const message = (update.message || update.edited_message) as
    | { chat?: { id?: number; type?: string }; from?: { username?: string; first_name?: string }; text?: string }
    | undefined;
  const chatId = message?.chat?.id;
  const text = message?.text;
  if (!chatId || !text) return;
  // Only private chats: group chats could leak personal data to other members.
  if (message?.chat?.type && message.chat.type !== "private") return;
  try {
    await handleMessage(String(chatId), text, message?.from?.username, message?.from?.first_name);
  } catch (e) {
    console.error("[bot] handle failed", e);
  }
}

/** Sends "class starts soon" reminders via the notification queue (deduplicated). */
export function queueUpcomingReminders(withinMinutes = 90): number {
  const now = new Date();
  const until = new Date(now.getTime() + withinMinutes * 60_000);
  const rows = all<{ id: number; org_id: number; group_id: number; group_name: string; starts_at: string; room: string | null; title: string }>(
    `SELECT sc.id, sc.org_id, sc.group_id, g.name AS group_name, sc.starts_at, sc.room, sc.title
     FROM schedules sc JOIN groups g ON g.id = sc.group_id WHERE sc.status = 'PLANNED' AND sc.starts_at > ? AND sc.starts_at <= ?`,
    now.toISOString(),
    until.toISOString(),
  );
  let queued = 0;
  for (const r of rows) {
    const settings = getOrgSettings(r.org_id);
    if (!settings.telegram.enabled || !settings.telegram.notifySchedule || !settings.notifications.scheduleChanges) continue;
    const when = fmtWhen(r.starts_at, tzOf(r.org_id));
    const users = all<{ user_id: number }>(
      `SELECT s.user_id FROM group_members gm JOIN students s ON s.id = gm.student_id WHERE gm.group_id = ?
       UNION SELECT t.user_id FROM groups g JOIN teachers t ON t.id = g.teacher_id WHERE g.id = ?`,
      r.group_id,
      r.group_id,
    );
    for (const u of users) {
      const hasTg = get("SELECT 1 AS x FROM telegram_accounts WHERE user_id = ? AND is_active = 1", u.user_id);
      if (!hasTg) continue;
      const ins = run(
        `INSERT OR IGNORE INTO notifications (org_id, user_id, type, title, body, channel, status, dedupe_key, created_at)
         VALUES (?, ?, 'REMINDER', 'Скоро занятие', ?, 'TELEGRAM', 'QUEUED', ?, ?)`,
        r.org_id,
        u.user_id,
        `Группа «${r.group_name}»: ${r.title} начнётся ${when}${r.room ? `, каб. ${r.room}` : ""}.`,
        `reminder:${r.id}:${u.user_id}:tg`,
        now.toISOString(),
      );
      queued += ins.changes;
    }
  }
  return queued;
}

export async function getBotUsername(): Promise<string | null> {
  const res = await tgCall<{ username?: string }>("getMe", {}, 5000);
  return res.ok && res.result?.username ? res.result.username : null;
}
