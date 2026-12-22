# EduPulse 18.1 — Visual Forensic Audit

## 1. 6-Tier Glass Material Integration
All 6 glass material classes in `src/app/globals.css` are actively integrated:
- `glass-deep`: `Card` (`data` / `deep` variants)
- `glass-crystal`: `Card` (`elevated` / `crystal` variants), Home `Learning Loop` & `Ecosystem` containers
- `glass-frosted`: `AppShell` Sidebar & sticky Header
- `glass-liquid`: Home floating capsule Header & Final CTA, `Card` (`floating` / `liquid` variants)
- `glass-ambient`: Home `Curriculum` bento card & `Card` (`ambient` variant)
- `glass-layer`: Home role metric tiles

## 2. Issues Found & Fixed
1. **Home Hero Light Theme (`390×844`):** H1 overlapped the dark ocean area of the 3D Earth; fixed with mobile frosted backing (`bg-bg/55 backdrop-blur-sm sm:bg-transparent`).
2. **Attendance Matrix (`/attendance`):** `AttendanceMatrix` called `/api/attendance?sessionId=...` instead of `/api/sessions/${s.id}`, causing empty student rows; fixed to `/api/sessions/${s.id}`.
3. **Users Table (`/users` at `854px` / `390px`):** Added `lg:hidden` card view, verified clean rendering with 0 horizontal overflow.
