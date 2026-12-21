# EDUPULSE 13.0 — FULL CODE AUDIT (PHASE 0)

## Scope
Checked: `src/app/`, `src/components/`, `src/lib/`, `db/`, `next.config.mjs`, `package.json`, `tests/`.

## Findings by Severity
1. **CRITICAL — Synchronous SQLite (`node:sqlite`) on Serverless**: `src/lib/db.ts` is synchronous; Vercel Serverless cannot persist `.data/edupulse.db` across cold starts. Fix: async repository layer on `pg` (Supabase Transaction Pooler).
2. **HIGH — Incomplete i18n in `(app)`**: `src/app/page.tsx` (`ROLE_SHOWCASE`) and internal `(app)/*` pages contain hardcoded Russian strings instead of `useI18n()`.
3. **HIGH — Demo Accounts in Production**: `src/app/login/page.tsx` exposes 5 demo account quick-login buttons unconditionally; should be gated behind `NEXT_PUBLIC_ENABLE_DEMO=true` in production.
4. **MEDIUM — Header Overlap on Narrow Viewports**: `AppShell` role badge and `LocaleSwitcher` can overlap around `776px` width.
5. **LOW — Version Branding**: Some titles still reference `EduPulse 6.0` instead of `EduPulse 13.0`.
