# EDUPULSE 12.0 — ARCHITECTURE MAP

- `src/app/page.tsx` — Public Landing & 3D Knowledge Globe (`CosmicScrollScene`)
- `src/app/login/page.tsx` — Auth & 5 Demo Roles
- `src/app/(app)/` — Authenticated Workspace (`AppShell`, `dashboard`, `attendance`, `schedule`, `groups`, `students`, `courses`, `assignments`, `knowledge-map`, `academy`, `achievements`, `leaderboard`, `portfolio`, `ai`, `telegram`, `reports`, `settings`, `profile`, `users`, `teachers`)
- `src/app/api/` — REST APIs (Auth, Attendance, Sessions, Courses, XP, AI, Telegram, Reports, Search, RBAC)
- `src/lib/` — `db.ts`, `auth.ts`, `rbac.ts`, `i18n.ts`, `region.ts`, `client.ts`, `tz.ts`
- `src/components/three/cosmic-scroll-scene.tsx` — Three.js Planetary Engine
