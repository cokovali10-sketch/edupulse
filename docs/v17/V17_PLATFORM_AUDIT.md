# EduPulse 17.0 — Platform Functional Audit

## 1. Summary of Platform Modules
- **Auth & RBAC (`src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/access.ts`):** Working. JWT HTTP-only cookies, `bcryptjs`, 5-role permissions matrix (`SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`), multi-tenant `org_id` isolation.
- **Database (`src/lib/db.ts`, `db/migrate.ts`):** Working. SQLite with WAL mode, foreign keys, and parameterized queries.
- **Dashboards (`src/app/(app)/dashboard/page.tsx`, `src/components/dashboard/*`):** Working with real DB data across all 5 roles; enhanced with localized quick actions, Refresh trigger, and Admin Reports shortcut.
- **Attendance (`src/app/(app)/attendance/page.tsx`, `/api/attendance`):** **Bug Found & Fixed** — `AttendanceMatrix` called `api(...)` instead of `api.get(...)`, silently failing and showing `"Нет данных по посещаемости для этой группы"`. Fixed to `api.get(...)` and `bg-surface`.
- **Students & Users (`/students`, `/users`):** Working; upgraded with `lg:hidden` mobile/tablet card views to prevent horizontal table clipping.
- **AI Mentor & Telegram (`/ai`, `/telegram`, `/api/ai/*`, `/api/telegram/*`):** Working with role-scoped context and explicit error handling when provider keys are absent.
- **Reports & Export (`/reports`, `/api/reports/export`):** Working XLSX export via `exceljs` and period analytics.
