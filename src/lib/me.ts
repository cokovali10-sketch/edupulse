"use client";

import { useEffect, useState } from "react";
import { api } from "./client";

export interface Me {
  user: {
    id: number;
    orgId: number | null;
    branchId: number | null;
    role: string;
    name: string;
    email: string;
    avatarColor: string | null;
    isDemo: boolean;
  };
  org: { id: number; name: string; timezone: string; slug?: string } | null;
  permissions: string[];
  unread: number;
  studentId: number | null;
  portfolioSlug: string | null;
  features?: Record<string, boolean>;
}

let cache: Promise<Me> | null = null;

export function clearMeCache() {
  cache = null;
}

export async function refreshMe(): Promise<Me> {
  cache = api.get<Me>("/api/auth/me");
  return cache;
}

/** Loads the current session once and shares it across client components. */
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!cache) cache = api.get<Me>("/api/auth/me");
    cache
      .then((m) => {
        if (alive) setMe(m);
      })
      .catch((e: unknown) => {
        cache = null;
        if (alive) setError(e instanceof Error ? e.message : "Ошибка");
      });
    return () => {
      alive = false;
    };
  }, []);
  const can = (p: string) => Boolean(me?.permissions.includes(p));
  return { me, error, can, role: me?.user.role ?? "", loading: !me && !error };
}
