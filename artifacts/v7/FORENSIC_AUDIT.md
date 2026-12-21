# EDUPULSE 7.0 — FORENSIC AUDIT (PHASE 0)

## 1. Обнаруженные проблемы на реальном сайте (`before/` скриншоты)
1. **Главная страница `/` (1440×900)**:
   - Ограничена 3 секциями (Hero, Bento Grid из 5 карточек, блок 5 ролей) — не хватает глубины и постепенного раскрытия продукта (Learning Intelligence, Knowledge Map, Live Academy, Analytics, AI Assistant, 3D Showcase, Final CTA).
   - 3D-сцена (`IcosahedronGeometry` + 2 кольца) выглядит слишком просто и мелко при `z = 8.2`.
2. **Страница входа `/login` (1440×900)**:
   - В текущем рендере 3D-сцена не отобразилась (`0 canvases` в аудите) из-за `hidden lg:flex` / ширины вьюпорта при первой загрузке.
3. **Типографика и анимации**:
   - Недостаточно выраженная иерархия между Display-заголовками и текстом, нет кинетического раскрытия секций при скролле вниз.
4. **Backend & SQLite**:
   - Проверим `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout`, и добавим автоматические тесты на изоляцию организаций для новых таблиц (`personal_goals`, `user_preferences`, `academy_events`).

## 2. План исправления (Phases 1–10)
1. **Phase 1**: Перестроить `/` в 11 выразительных секций с разными композициями (Cinematic Hero, Ecosystem, 5 Roles, Learning Intelligence, Knowledge Map preview, Live Academy, Analytics & Progress, Personal Learning Journey, AI Assistant, Interactive 3D Showcase, Final CTA).
2. **Phase 2**: Переработать 3D-модель (сравнить 3 прототипа: Cosmic Crystal, Quantum Mechanism, Neural Singularity) и выбрать лучший без обрезания на 1920/1440/1366/390/320.
3. **Phase 3–4**: Усилить Motion System и проверить все 5 ролей + `/login`.
4. **Phase 5–8**: Провести аудит SQLite/API/RBAC, добавить тесты изоляции, снять `after/` и `mobile/` скриншоты.
