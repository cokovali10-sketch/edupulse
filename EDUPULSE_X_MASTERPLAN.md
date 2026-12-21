# EDUPULSE X — MASTERPLAN & AUDIT (EDUVERSE EDITION)

## 1. Аудит текущего состояния (Phase 0)

### 1.1. Что уже сильно работает
- **Архитектура**: Next.js 15 App Router, SQLite (`better-sqlite3`), 60 маршрутов (API + UI), строгий `requireUser()` + `roleHasPermission()` + tenant isolation по `org_id`.
- **Бизнес-модули**: 5 ролей (`SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`), посещаемость с массовыми отметками, задания с проверкой и XP-реестром (append-only), курсы с модулями/уроками, портфолио с модерацией и публичной страницей `/p/[slug]`, достижения, рейтинг, отчёты с CSV/XLSX экспортом, AI-помощник на инструментах, Telegram-бот `@EdupulseAiBot`.
- **Визуальная база v6**: палитра **Obsidian Aurora** (`#080A10`, `#101523`, `#8875FF`, `#65DDF2`), Light Theme (**Pearl & Frosted Lavender**), 7-уровневая иерархия материалов, Crystal Intelligence 3D.

### 1.2. Обнаруженные визуальные и UX-проблемы
1. **Отсутствие единого Command Center & Global Search (`Ctrl+K`)**: для перехода к конкретному ученику, группе или созданию задания нужно вручную идти в боковое меню.
2. **Одинаковость 3D-сцены**: на страницах разделов (Courses, Reports, Portfolio) не хватает специализированных 3D-сцен, а сам Quantum Core не отражает живые состояния (Thinking, Learning, Achievement, Focus).
3. **Недостающая глубина учебной аналитики для ученика и преподавателя**: нет интерактивной **Knowledge Map** (карты знаний по курсам/модулям/заданиям), **Learning Intelligence** (объяснимых рекомендаций по слабым темам) и **Adaptive Learning Path** (следующего шага).
4. **Нет живой соревновательной механики уровня академии**: не хватает модуля **Live Academy** (задачи недели, турниры, групповые цели с антинакруткой).
5. **Уведомления**: колокольчик в шапке показывает плоский список без фильтрации по категориям и быстрого перехода к событию.

---

## 2. Архитектура EduPulse X (Eduverse)

| Направление | Решение в EduPulse X |
|---|---|
| **Дизайн-система** | **Eduverse / Obsidian Aurora** + **Pearl & Frosted Lavender** (Light), задокументированная в `DESIGN_SYSTEM.md` |
| **3D-движок** | `Eduverse Quantum Core` с режимами состояний (`idle`, `thinking`, `learning`, `focus`, `achievement`, `notification`, `transition`), специализированными вариантами (`quantum`, `courses`, `analytics`, `portfolio`) и пользовательским тумблером 3D |
| **Интерактивность** | Global Search + Command Center (`Ctrl+K`), фильтруемый Notification Center |
| **Новые учебные модули** | Knowledge Map (`/knowledge-map`), Learning Intelligence + Adaptive Path (`/api/knowledge-map`), Live Academy (`/academy`, `/api/academy`) |
| **Безопасность** | Миграция `003_edupulse_x.sql` (аддитивная), RBAC и tenant isolation для всех новых API, защита от накрутки в Live Academy (`UNIQUE(event_id, student_id)` + транзакционный XP) |
