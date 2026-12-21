# EDUPULSE 12.0 — FORENSIC AUDIT (PHASE 0)

## 1. Current Stack & Baseline
- **Framework**: Next.js 15.5.31 (App Router), React 19, TypeScript, Tailwind CSS.
- **3D & Motion**: Three.js (`UnrealBloomPass`, `PMREMGenerator`, `RoomEnvironment`, 2K Earth textures, custom Fresnel shader), Framer Motion.
- **Database**: SQLite via `node:sqlite` (WAL mode, `.data/edupulse.db`), `@supabase/supabase-js` + `pg` installed and configured in `.env.local` (Transaction Pooler).
- **Routes**: 67 App Router routes (pages + REST APIs).
- **Tests**: 7 Vitest suites / 23 passing tests.

## 2. Identified Gaps for v12.0
1. **Design System & Homepage**: Homepage (`/`) needs expansion into a full Future Intelligence Ecosystem with 5 interactive experiences (*Eduverse Control*, *Neural Knowledge Map*, *AI Command Experience*, *Live Academy Arena*, *Future Learning Journey*).
2. **3D Engine**: Current Earth needs enhanced shader layering, orbital intelligence nodes, and scroll-choreographed camera states.
3. **i18n**: `/` and `/login` support `RU/KZ/EN`, while internal `(app)` pages are still primarily Russian.
4. **PostgreSQL / Vercel**: API routes currently use synchronous `node:sqlite`; full Supabase Postgres migration requires an async repository layer.
5. **Product Modules**: Need Smart Study Planner, Learning Timeline, Intelligent Notification Center, and Resource Library.
