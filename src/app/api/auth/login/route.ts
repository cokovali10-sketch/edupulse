import { NextResponse } from "next/server";
import { z } from "zod";
import { route, readJson, validate, badRequest, ApiError, clientIp } from "@/lib/api";
import { get, run, parseJson } from "@/lib/db";
import { verifyPassword, signSessionToken, sessionCookieOptions, SESSION_COOKIE, type Role } from "@/lib/auth";
import { audit } from "@/lib/audit";

const schema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Некорректный email"),
  password: z.string().min(1).max(200),
});

// Simple brute-force protection: track failed attempts per email+IP in memory.
const failures = new Map<string, { count: number; until: number }>();

export const POST = route({ isPublic: true, limit: 20 }, async (req, { ip }) => {
  const body = validate(schema, await readJson(req));
  const key = `${ip}:${body.email}`;
  const f = failures.get(key);
  if (f && f.count >= 8 && f.until > Date.now()) {
    throw new ApiError(429, "Слишком много неудачных попыток входа. Попробуйте через несколько минут.");
  }
  const user = get<{
    id: number;
    org_id: number | null;
    email: string;
    password_hash: string;
    full_name: string;
    role: Role;
    is_active: number;
    is_demo: number | null;
    settings: string | null;
  }>(
    `SELECT u.id, u.org_id, u.email, u.password_hash, u.full_name, u.role, u.is_active, o.is_demo, o.settings
     FROM users u LEFT JOIN organizations o ON o.id = u.org_id WHERE u.email = ?`,
    body.email,
  );
  if (!user || !verifyPassword(body.password, user.password_hash)) {
    const cur = failures.get(key) ?? { count: 0, until: 0 };
    failures.set(key, { count: cur.count + 1, until: Date.now() + 10 * 60_000 });
    throw badRequest("Неверный email или пароль");
  }
  if (!user.is_active) throw new ApiError(403, "Аккаунт деактивирован. Обратитесь к администратору центра.");
  failures.delete(key);

  run("UPDATE users SET last_login_at = ? WHERE id = ?", new Date().toISOString(), user.id);
  const token = await signSessionToken(user.id, user.role);
  audit({
    orgId: user.org_id,
    actorId: user.id,
    actorName: user.full_name,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    ip: clientIp(req),
  });
  const res = NextResponse.json({
    ok: true,
    data: { id: user.id, role: user.role, name: user.full_name, email: user.email, orgId: user.org_id },
  });
  const isHttps = req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://");
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(isHttps));
  return res;
});
