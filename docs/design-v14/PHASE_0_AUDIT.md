# EduPulse 14.0 — Phase 0 Audit

## 1. Repository & Environment
- **Location:** `D:\edupulse`
- **Git Branch:** `feature/edupulse-v14-transformation` (branched from clean `master` at `9993d7d EduPulse 13.0`)
- **Remote:** `https://github.com/cokovali10-sketch/edupulse.git`
- **Stack:** Next.js 15.5.31, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 3.4.19, Framer Motion 15.0.3, Three.js 0.187.0, Recharts 3.11.3, Lucide React 1.94.0, Vitest 5.1.2.

## 2. Baseline Verification
- `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
- `npm test` (`vitest run`): **PASS** (7 test files, 23/23 tests passing)
- Playwright: Available (`1.66.1` via `npx playwright`)

## 3. Existing Routes & Structure
### Public Routes
- `/` (Landing / Home)
- `/login` (Authentication)
- `/p/[slug]` (Public Portfolio)

### Authenticated App Routes (`src/app/(app)/`)
- `/dashboard` (Role-based: `SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`)
- `/academy`, `/achievements`, `/ai`, `/assignments`, `/attendance`, `/courses`, `/courses/[id]`, `/groups`, `/groups/[id]`, `/knowledge-map`, `/leaderboard`, `/portfolio`, `/profile`, `/reports`, `/schedule`, `/settings`, `/students`, `/students/[id]`, `/teachers`, `/telegram`, `/users`

### Core Components (`src/components/`)
- `app-shell.tsx`, `brand-logo.tsx`, `charts.tsx`, `command-center.tsx`, `locale-switcher.tsx`, `motion.tsx`, `providers.tsx`, `public-portfolio.tsx`, `ui.tsx`
- Subdirectories: `dashboard/`, `home/`, `three/`

## 4. Initial Design & Architecture Observations
- Tailwind config uses CSS variables (`--c-bg`, `--c-surface`, `--c-primary`, `--c-secondary`, `--c-accent`, etc.) with `darkMode: ["class", '[data-theme="dark"]']`.
- Multiple legacy design docs exist (`DESIGN_SYSTEM.md`, `DESIGN_V3.md`, `DESIGN_V4.md`, `REDESIGN_AUDIT.md`) — these will be unified into `docs/design/DESIGN_SYSTEM.md`.
- Baseline is stable and all business logic/API routes are intact and must be preserved.
