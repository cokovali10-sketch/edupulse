# EDUPULSE X — CHANGELOG

## Новые модули и функции (Phase 4)
1. **Knowledge Map, Learning Intelligence & Adaptive Learning Path**
   - Миграция и API: [knowledge-map/route.ts](file:///D:/edupulse/src/app/api/knowledge-map/route.ts) (RBAC + tenant isolation; для `PARENT` — проверка связи родитель-ученик, для `TEACHER` — группы преподавателя).
   - UI: [knowledge-map/page.tsx](file:///D:/edupulse/src/app/(app)/knowledge-map/page.tsx) — интерактивный граф курсов/модулей/уроков, 3D-сцена «Созвездие курсов» (`variant="courses"`, `mode="learning"`), объяснимые рекомендации по зонам риска и адаптивный пошаговый маршрут.
2. **Global Search & Command Center (`Ctrl+K`)**
   - API: [search/route.ts](file:///D:/edupulse/src/app/api/search/route.ts) — поиск по ученикам, преподавателям, курсам, группам, заданиям, уведомлениям и разделам с фильтрацией по RBAC и `org_id`.
   - UI: [command-center.tsx](file:///D:/edupulse/src/components/command-center.tsx) + интеграция в [app-shell.tsx](file:///D:/edupulse/src/components/app-shell.tsx).
3. **Live Academy (турниры, задачи недели, цели сезона)**
   - Миграция: [003_edupulse_x.sql](file:///D:/edupulse/db/migrations/003_edupulse_x.sql) (`academy_events`, `academy_participations` с `UNIQUE(event_id, student_id)`).
   - API: [academy/route.ts](file:///D:/edupulse/src/app/api/academy/route.ts), [academy/[id]/join/route.ts](file:///D:/edupulse/src/app/api/academy/[id]/join/route.ts) — антинакрутка XP через транзакционный `awardXp`.
   - UI: [academy/page.tsx](file:///D:/edupulse/src/app/(app)/academy/page.tsx).
4. **Notification Center (фильтры)**
   - Добавлен фильтр `Все` / `Новые` в выпадающем центре уведомлений в [app-shell.tsx](file:///D:/edupulse/src/components/app-shell.tsx).

## 3D, Дизайн-система и Документация (Phase 1–3)
- **Eduverse Quantum Core** ([neural-core.tsx](file:///D:/edupulse/src/components/three/neural-core.tsx)): добавлены 7 режимов (`idle`, `thinking`, `learning`, `focus`, `achievement`, `notification`, `transition`), 4 специализированных 3D-варианта (`quantum`, `courses`, `analytics`, `portfolio`) и пользовательский переключатель 3D в [app-shell.tsx](file:///D:/edupulse/src/components/app-shell.tsx).
- Интегрированы специализированные 3D-сцены на [reports/page.tsx](file:///D:/edupulse/src/app/(app)/reports/page.tsx) (`Analytics Core`) и [ai/page.tsx](file:///D:/edupulse/src/app/(app)/ai/page.tsx) (`Quantum Core` с реакцией `thinking`).
- Адаптивность `320px`: добавлены `min-w-0` ограничения для grid-колонок на `/knowledge-map` и `/academy`.
- Созданы [EDUPULSE_X_MASTERPLAN.md](file:///D:/edupulse/EDUPULSE_X_MASTERPLAN.md) и [DESIGN_SYSTEM.md](file:///D:/edupulse/DESIGN_SYSTEM.md).
