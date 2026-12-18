export class ClientError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

/** Typed fetch wrapper for EduPulse API routes. Always sends cookies (session). */
export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = "GET", body, signal } = options;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new ClientError(0, "Нет соединения с сервером. Проверьте интернет и попробуйте снова.");
  }
  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    json = null;
  }
  if (!res.ok || !json?.ok) {
    const msg =
      json?.error ||
      (res.status === 401
        ? "Сессия истекла. Войдите снова."
        : res.status === 403
          ? "Недостаточно прав"
          : res.status === 429
            ? "Слишком много запросов. Подождите немного."
            : res.status >= 500
              ? "Ошибка сервера. Попробуйте позже."
              : `Ошибка запроса (${res.status})`);
    if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/login")) {
      window.location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    }
    throw new ClientError(res.status, msg, json?.details);
  }
  return json.data as T;
}

api.get = <T = unknown>(path: string, signal?: AbortSignal) => api<T>(path, { signal });
api.post = <T = unknown>(path: string, body: unknown = {}) => api<T>(path, { method: "POST", body });
api.patch = <T = unknown>(path: string, body: unknown = {}) => api<T>(path, { method: "PATCH", body });
api.put = <T = unknown>(path: string, body: unknown = {}) => api<T>(path, { method: "PUT", body });
api.del = <T = unknown>(path: string, body?: unknown) => api<T>(path, { method: "DELETE", body });

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Произошла ошибка";
}

// ── Formatting helpers ───────────────────────────────────────────────────────

export function fmtDate(iso: string | null | undefined, tz?: string, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", { timeZone: tz, day: "2-digit", month: "short", year: "numeric", ...opts }).format(d);
  } catch {
    return iso;
  }
}

export function fmtDateTime(iso: string | null | undefined, tz?: string): string {
  return fmtDate(iso, tz, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function fmtTime(iso: string | null | undefined, tz?: string): string {
  return fmtDate(iso, tz, { hour: "2-digit", minute: "2-digit" });
}

export function fmtDayMonth(iso: string | null | undefined, tz?: string): string {
  return fmtDate(iso, tz, { day: "2-digit", month: "2-digit" });
}

export function fmtWeekday(iso: string | null | undefined, tz?: string): string {
  return fmtDate(iso, tz, { weekday: "short" });
}

export function fmtRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("ru-RU", { numeric: "auto" });
  if (abs < 60_000) return "только что";
  if (abs < 3600_000) return rtf.format(-Math.round(diff / 60_000), "minute");
  if (abs < 86400_000) return rtf.format(-Math.round(diff / 3600_000), "hour");
  if (abs < 30 * 86400_000) return rtf.format(-Math.round(diff / 86400_000), "day");
  return fmtDate(iso);
}

export function fmtNum(n: number | null | undefined): string {
  return new Intl.NumberFormat("ru-RU").format(Number(n ?? 0));
}

export function initials(name: string | null | undefined): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const d = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (d > 1 && d < 5) return few;
  if (d === 1) return one;
  return many;
}

export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function toLocalInput(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
}

export const ATT_STATUS: Record<string, { label: string; short: string; tone: "success" | "danger" | "warning" | "info" | "muted" }> = {
  PRESENT: { label: "Присутствует", short: "Н", tone: "success" },
  LATE: { label: "Опоздал", short: "О", tone: "warning" },
  ABSENT: { label: "Отсутствует", short: "Н/Б", tone: "danger" },
  EXCUSED: { label: "Уважительная причина", short: "У", tone: "info" },
};

export const ROLE_RU: Record<string, string> = {
  SUPER_ADMIN: "Суперадминистратор",
  ADMIN: "Администратор",
  TEACHER: "Преподаватель",
  STUDENT: "Ученик",
  PARENT: "Родитель",
};

export const SOURCE_RU: Record<string, string> = {
  attendance: "Посещаемость",
  assignment: "Задания",
  module: "Модули",
  project: "Проекты",
  achievement: "Достижения",
  manual: "Ручное начисление",
  adjustment: "Корректировка",
  correction: "Корректировка",
};

export const RARITY: Record<string, { label: string; cls: string }> = {
  common: { label: "Обычное", cls: "bg-line/15 text-muted" },
  rare: { label: "Редкое", cls: "bg-secondary/15 text-secondary" },
  epic: { label: "Эпическое", cls: "bg-primary/20 text-accent" },
  legendary: { label: "Легендарное", cls: "bg-warning/20 text-warning" },
};
