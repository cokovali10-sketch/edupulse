# EDUPULSE 13.0 — PRODUCTION READINESS

- **`.env.example`**: Missing template for `SESSION_SECRET`, `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_ENABLE_DEMO`.
- **Health Check**: Add `/api/health` endpoint returning `{ ok: true, db: "ok" }` for uptime monitoring.
- **Demo Gating**: Gate demo login buttons on `/login` so production deployments can disable demo mode via env.
