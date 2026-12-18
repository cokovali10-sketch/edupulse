import { describe, expect, it } from "vitest";
import {
  hashPassword,
  sessionCookieOptions,
  signSessionToken,
  toSessionUser,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";

describe("authentication primitives", () => {
  it("hashes and verifies passwords with bcrypt", () => {
    const hash = hashPassword("Demo1234!");
    expect(hash).not.toContain("Demo1234!");
    expect(verifyPassword("Demo1234!", hash)).toBe(true);
    expect(verifyPassword("wrong", hash)).toBe(false);
  });

  it("signs and verifies session tokens", async () => {
    const token = await signSessionToken(7, "ADMIN");
    expect(await verifySessionToken(token)).toEqual({ userId: 7 });
    expect(await verifySessionToken(token.slice(0, -2) + "xx")).toBeNull();
    expect(await verifySessionToken("not-a-token")).toBeNull();
  });

  it("uses a secure session cookie", () => {
    const opts = sessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBeGreaterThan(0);
  });

  it("never builds a session for inactive or missing users", () => {
    const base = {
      id: 1,
      org_id: 1,
      branch_id: null,
      email: "u@test.local",
      full_name: "User",
      role: "STUDENT" as const,
      avatar_color: null,
      is_active: 1,
    };
    expect(toSessionUser(base)?.role).toBe("STUDENT");
    expect(toSessionUser({ ...base, is_active: 0 })).toBeNull();
    expect(toSessionUser(undefined)).toBeNull();
  });
});
