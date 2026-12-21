import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { cache } from "react";
import { get } from "./db";
import type { Role } from "./rbac";
export type { Role };

export const SESSION_COOKIE = "edupulse_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionUser {
  id: number;
  orgId: number | null;
  branchId: number | null;
  role: Role;
  name: string;
  email: string;
  avatarColor: string | null;
  isDemo: boolean;
}

function secretKey(): Uint8Array {
  let secret = process.env.AUTH_SECRET || "";
  if (!secret) {
    const file = path.join(process.cwd(), ".data", "secret");
    try {
      if (fs.existsSync(file)) secret = fs.readFileSync(file, "utf8").trim();
      if (!secret) {
        secret = crypto.randomBytes(48).toString("hex");
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, secret, { mode: 0o600 });
      }
    } catch {
      secret = "dev-only-insecure-fallback-secret-please-set-AUTH_SECRET";
    }
  }
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

export async function signSessionToken(userId: number, role: Role): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<{ userId: number } | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isFinite(id)) return null;
    return { userId: id };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(isHttps = false) {
  const forceHttps = process.env.APP_URL?.startsWith("https://") ?? false;
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps || forceHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

interface UserRow {
  id: number;
  org_id: number | null;
  branch_id: number | null;
  email: string;
  full_name: string;
  role: Role;
  avatar_color: string | null;
  is_active: number;
}

export function toSessionUser(u: UserRow | undefined, isDemo = false): SessionUser | null {
  if (!u || !u.is_active) return null;
  return {
    id: u.id,
    orgId: u.org_id,
    branchId: u.branch_id,
    role: u.role,
    name: u.full_name,
    email: u.email,
    avatarColor: u.avatar_color,
    isDemo,
  };
}

export function loadSessionUser(userId: number): SessionUser | null {
  const u = get<UserRow & { is_demo?: number }>(
    `SELECT u.id, u.org_id, u.branch_id, u.email, u.full_name, u.role, u.avatar_color, u.is_active, o.is_demo
     FROM users u LEFT JOIN organizations o ON o.id = u.org_id WHERE u.id = ?`,
    userId,
  );
  if (!u) return null;
  const su = toSessionUser(u, Boolean(u.is_demo));
  return su;
}

/** Reads and verifies the session from cookies. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const payload = await verifySessionToken(token);
    if (!payload) return null;
    return loadSessionUser(payload.userId);
  } catch {
    return null;
  }
});

/** Resolves a session directly from a raw cookie header (used by tests / bot integrations). */
export async function getSessionFromCookieHeader(cookieHeader: string | null | undefined): Promise<SessionUser | null> {
  if (!cookieHeader) return null;
  const match = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;
  const token = decodeURIComponent(match.slice(SESSION_COOKIE.length + 1));
  const payload = await verifySessionToken(token);
  if (!payload) return null;
  return loadSessionUser(payload.userId);
}
