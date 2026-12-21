# EDUPULSE 12.0 — TECH DEBT REGISTER

1. **Synchronous SQLite Coupling**: `src/lib/db.ts` (`all`, `get`, `run`) is synchronous; migrating to Supabase Postgres requires async repository refactoring.
2. **Partial i18n in `(app)`**: Internal workspace pages use hardcoded Russian strings instead of `useI18n()`.
3. **Header Responsiveness**: On narrow viewports (`~776px`), role badge and `LocaleSwitcher` need tighter flex-wrap spacing.
4. **Static Version Labels**: Some titles still reference `EduPulse 6.0` instead of `EduPulse 12.0`.
