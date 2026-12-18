import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "./auth";
import { roleHasPermission } from "./rbac";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, message, details);
export const unauthorized = (message = "Требуется авторизация") => new ApiError(401, message);
export const forbidden = (message = "Недостаточно прав") => new ApiError(403, message);
export const notFound = (message = "Не найдено") => new ApiError(404, message);
export const conflict = (message: string, details?: unknown) => new ApiError(409, message, details);

export function json(data: unknown, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status: number, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, details }, { status });
}

// ── In-memory sliding-window rate limiter ─────────────────────────────────────
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs = 60_000): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    }
    return { allowed: true, retryAfter: 0 };
  }
  b.count += 1;
  if (b.count > limit) return { allowed: false, retryAfter: Math.ceil((b.reset - now) / 1000) };
  return { allowed: true, retryAfter: 0 };
}

export function resetRateLimits() {
  buckets.clear();
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

/** Rejects cross-site state-changing requests when an Origin header is present. */
function originAllowed(req: NextRequest): boolean {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl, tests, bot) do not send Origin
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export interface RouteOptions {
  /** Permission code required for the caller's role. */
  permission?: string;
  /** Skip authentication entirely. */
  isPublic?: boolean;
  /** Requests per minute per IP for this route (default from RATE_LIMIT_PER_MIN or 120). */
  limit?: number;
}

type Handler<P> = (
  req: NextRequest,
  ctx: { user: SessionUser; params: P; ip: string; orgId: number },
) => Promise<unknown>;

function wantsOrg(permission?: string): boolean {
  // Routes that only super admins use don't need an org context.
  return permission !== "settings.manage" && permission !== "users.manage" ? true : true;
}

/**
 * Wraps a route handler with rate limiting, CSRF origin check, authentication,
 * RBAC permission check, organisation scoping and uniform error handling.
 */
export function route<P extends Record<string, string> = Record<string, string>>(
  opts: RouteOptions,
  handler: Handler<P>,
) {
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    try {
      const ip = clientIp(req);
      const limit = opts.limit ?? (Number(process.env.RATE_LIMIT_PER_MIN) || 120);
      const rl = rateLimit(`${ip}:${req.nextUrl.pathname}:${req.method}`, limit);
      if (!rl.allowed) {
        const res = jsonError("Слишком много запросов. Попробуйте позже.", 429);
        res.headers.set("Retry-After", String(rl.retryAfter));
        return res;
      }
      if (!originAllowed(req)) return jsonError("Запрос отклонён проверкой Origin", 403);

      let user: SessionUser | null = null;
      if (!opts.isPublic) {
        user = await getSessionUser();
        if (!user) return jsonError("Требуется авторизация", 401);
        if (opts.permission && !roleHasPermission(user.role, opts.permission)) {
          return jsonError("Недостаточно прав для этого действия", 403);
        }
      }
      const params = context ? await context.params : ({} as P);
      const orgId = user?.orgId ?? 0;
      if (!opts.isPublic && wantsOrg(opts.permission) && user && user.role !== "SUPER_ADMIN" && !orgId) {
        return jsonError("Пользователь не привязан к образовательному центру", 403);
      }
      const data = await handler(req, { user: user as SessionUser, params, ip, orgId });
      if (data instanceof NextResponse) return data;
      if (data instanceof Response) return data;
      return NextResponse.json({ ok: true, data });
    } catch (err) {
      if (err instanceof ApiError) return jsonError(err.message, err.status, err.details);
      const message = err instanceof Error ? err.message : "Внутренняя ошибка сервера";
      if (message.includes("UNIQUE constraint failed")) {
        return jsonError("Запись с такими данными уже существует", 409);
      }
      console.error("[api]", req.method, req.nextUrl.pathname, err);
      return jsonError(process.env.NODE_ENV === "production" ? "Внутренняя ошибка сервера" : message, 500);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    const body = await req.json();
    if (body === null || typeof body !== "object") throw new Error("bad");
    return body as T;
  } catch {
    throw badRequest("Некорректный JSON в теле запроса");
  }
}

/** Validates data against a Zod schema, throwing a 400 with readable field errors. */
export function validate<T>(schema: { safeParse: (d: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, data: unknown): T {
  const res = schema.safeParse(data);
  if (!res.success) {
    const details = res.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw badRequest(details[0] ? `${details[0].field ? details[0].field + ": " : ""}${details[0].message}` : "Ошибка валидации", details);
  }
  return res.data;
}

export function intParam(v: string | null | undefined, fallback: number | null = null): number | null {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function pageParams(url: URL, defaultSize = 20) {
  const page = Math.max(1, intParam(url.searchParams.get("page"), 1) || 1);
  const size = Math.min(100, Math.max(1, intParam(url.searchParams.get("size"), defaultSize) || defaultSize));
  return { page, size, offset: (page - 1) * size };
}
