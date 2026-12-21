# EDUPULSE 13.0 — SECURITY AUDIT

- **Auth & Sessions (`src/lib/auth.ts`)**: Uses `jose` HS256 JWT in `httpOnly` cookie `edupulse_session`. Requires `SESSION_SECRET` env var in production.
- **RBAC & Tenant Isolation (`src/lib/rbac.ts`, `src/lib/api.ts`)**: All API routes enforce `route({ permission }, ...)` and `orgId` scoping.
- **Parent-Child Isolation**: `PARENT` role is strictly scoped to linked `student_id`s.
- **Action Items**: Gate demo quick-login buttons behind `NEXT_PUBLIC_ENABLE_DEMO` and provide `.env.example` without secrets.
