# EduPulse 17.0 — Security Report

- **RBAC & Multi-Tenancy:** Server-side checks via `requireRole` / `org_id` scoping verified in `tests/access.test.ts` and `tests/auth.test.ts`.
- **Demo Mode Safety:** `NEXT_PUBLIC_ENABLE_DEMO` only controls client-side quick-fill UI on `/login`; all authentication still goes through `POST /api/auth/login` with `bcryptjs` verification and rate limiting.
- **Database Safety:** Local SQLite backed up to `.data/edupulse.db.bak-v16`; no user or organization records were deleted.
