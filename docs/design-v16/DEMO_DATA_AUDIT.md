# EduPulse 16.0 — Demo Data Audit

Database backed up to `.data/edupulse.db.bak-v16` prior to audit.

## 1. Classification of SQLite Records (`D:\edupulse\.data\edupulse.db`)
- **Real Organization:** `id: 1`, `Juniors.kz` (`slug: edupulse-demo`, `is_demo: 1`)
- **Real Teacher:** `id: 3` (`Жусупов Абылайхан Сагитович`, `teacher@edupulse.demo`)
- **Real Students (53 accounts):** `id: 16..68` (`student.dec26.1@edupulse.kz` – `student.dec26.53@edupulse.kz`) — **PRESERVED**
- **Primary Demo Accounts (5 accounts, password `Demo1234!`):**
  - `super@edupulse.demo` (`SUPER_ADMIN`)
  - `admin@edupulse.demo` (`ADMIN`)
  - `teacher@edupulse.demo` (`TEACHER`)
  - `student@edupulse.demo` (`STUDENT`)
  - `parent@edupulse.demo` (`PARENT`)
- **Secondary Seeded Demo Accounts (10 accounts):** `teacher2@edupulse.demo`, `student2..8@edupulse.demo`, `parent2..3@edupulse.demo` — retained in DB to avoid breaking foreign-key references in existing attendance/group records.
- **Hardcoded "Иван Иванов" in `src/`:** 0 occurrences found.
