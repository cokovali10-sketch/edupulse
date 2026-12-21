# TODO.md — EduPulse 2.0

## Завершено в EduPulse 2.0
- [x] Полный аудит проекта (`REDESIGN_AUDIT.md`)
- [x] Аддитивная миграция БД (`db/migrations/002_v2_enhancements.sql`)
- [x] Исправление всех критических backend-багов (IDOR, XP, RBAC, TZ, Telegram)
- [x] Дизайн-система Dark Premium EdTech + Light Theme + `ConfirmDialog` / `SafeImage`
- [x] Переработка навигации (`AppShell`) и всех 5 ролевых дашбордов на реальных данных
- [x] Обновление всех модулей и интеграция фотографий (`src/lib/media.ts`, `IMAGE_SOURCES.md`)
- [x] Регрессионные тесты (`tests/regression.test.ts`) + TypeScript + Production Build

## Опциональные улучшения для будущих версий (v2.1+)
- [ ] Интеграция онлайн-оплаты / биллинга абонементов
- [ ] Экспорт расписания в `.ics` (iCalendar)
- [ ] Загрузка пользовательских изображений обложек напрямую в локальное/S3 хранилище
