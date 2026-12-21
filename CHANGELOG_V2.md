# CHANGELOG_V2.md — EduPulse 2.0

## Обзор релиза
Масштабная вторая итерация платформы **EduPulse**: полный аудит безопасности и бизнес-логики, исправление критических багов, переход на дизайн-систему **Dark Premium EdTech** с полноценной **Light Theme**, переработка дашбордов всех 5 ролей на реальных данных SQLite, улучшение модулей, интеграция легальной фотографии с fallback и расширение регрессионных тестов.

## 1. Аудит и исправления безопасности / backend
- **Cross-org IDOR & RBAC**:
  - `src/app/api/assignments/[id]/route.ts`: проверка `user.orgId === assignmentOrgId` для `ADMIN`.
  - `src/app/api/submissions/[id]/review/route.ts`: проверка `sub.org_id` и исправление поиска активной XP-транзакции (`source_id = ? OR source_id LIKE ?`), чтобы повторная проверка после возврата корректно начисляла/отменяла XP без дублей.
  - `src/app/api/attendance/route.ts`: проверка `assertGroupAccess` при фильтрации по `groupId` и корректные границы дат `from`/`to` в часовом поясе центра (`startOfDayInTz`).
  - `src/app/api/portfolio/route.ts`: исправлен 403 для `TEACHER` и `PARENT` на `GET`; добавлены `studentName`, `grade`, `achievements`, `completedCourses`.
  - `src/app/api/portfolio/projects/[id]/route.ts`: вызов `evaluateAchievements` при публикации черновика проекта.
  - `src/app/api/leaderboard/route.ts`: сохранение доступа к `group`/`course` рейтингам для учеников и родителей при отключённом общем рейтинге центра.
  - `src/lib/attendance.ts`: корректное отображение времени пропуска в часовом поясе центра, исправление флага `xpRevoked` при замене `PRESENT` → `LATE`.
  - `src/lib/session.ts`: добавлен вывод `corrections` (история корректировок посещаемости из `audit_logs`).
  - `src/app/api/groups/[id]/route.ts`: исправлена проверка `isOwnerTeacher`, валидация `branchId`, синхронизация `schedules.teacher_id` будущих занятий.
  - `src/lib/telegram-bot.ts`: исправлен регистронезависимый разбор кнопок клавиатуры (`toLowerCase()`), добавлены команды `/link КОД` и `/status`.
  - `src/app/api/telegram/test/route.ts` и `link/route.ts`: тестовая отправка с реальной проверкой ответа Telegram API, сохранение активного кода и лог последних 10 доставок.
- **Аддитивная миграция БД**: `db/migrations/002_v2_enhancements.sql` (поля `courses.cover_url`, `courses.duration_hours`, `assignments.resource_url`, `achievements.category` + индексы).

## 2. Дизайн-система: Dark Premium EdTech + Light Theme
- Обновлена палитра в `src/app/globals.css` и `tailwind.config.ts`: `#080B14`, `#0D1220`, `#0A1020`, `#111827`, `#172033`, `#253149`, `#8B5CF6`, `#6366F1`, `#22D3EE`, `#34D399`, `#FBBF24`, `#FB7185`, `#F8FAFC`, `#94A3B8`, а также контрастная светлая тема.
- Расширен `src/components/ui.tsx`: `ConfirmDialog`, `Dropdown`, `Tooltip`, `Table`, `SafeImage` с ленивой загрузкой и fallback, `Dialog`.
- Переработана боковая навигация `src/components/app-shell.tsx`: сворачиваемый/разворачиваемый режим на десктопе, сгруппированные разделы по ролям, мобильный drawer, профиль и уведомления.

## 3. Аналитика, графики и дашборды ролей
- Переработаны графики в `src/components/charts.tsx` с динамической палитрой Dark/Light: `ActivityChart`, `XpTrendChart`, `LevelDistributionChart`, `ReportDailyChart`, `XpSourceChart`, `GroupRateChart`, `StatusDonutChart`, `SessionCompareChart`.
- Расширен `src/lib/dashboard.ts` и разделены панели ролей в `src/components/dashboard/`:
  - **Администратор / Суперадминистратор**: фильтры периода (`неделя`/`месяц`/`год`), филиала, преподавателя и группы; дельты к прошлому периоду; структура пропусков; популярность курсов; активность преподавателей; статистика филиалов.
  - **Преподаватель**: динамика посещаемости, сравнение последних занятий, прогресс по темам, список учеников зоны риска.
  - **Ученик**: динамика XP, история уровней, прогресс по курсам и модулям, задания и достижения.
  - **Родитель**: переключатель детей, динамика XP, посещаемость, отзывы преподавателей.

## 4. Доработка модулей и фотографии
- Добавлен реестр легальных изображений `src/lib/media.ts` и документация лицензий `IMAGE_SOURCES.md` (Pexels CDN).
- Обновлены главная страница (`src/app/page.tsx`) и страница входа (`src/app/login/page.tsx`).
- Исправлены и улучшены: `students`, `students/[id]`, `teachers`, `groups`, `groups/[id]`, `courses`, `courses/[id]`, `schedule` (добавлен вид «День», фильтры, мобильная повестка месяца), `attendance` (массовые кнопки, история корректировок, TZ-фильтры), `assignments` (материалы, черновики, синхронизация URL), `portfolio` & `public-portfolio` (обложки, фильтры, достижения, курсы, модерация), `achievements` (категории, прогресс-бары), `leaderboard` (мобильный подиум и карточки), `reports` (TZ-инициализация, фильтр преподавателя, безопасный fetch-экспорт), `ai` (Markdown, `/`-команды, мобильный сайдбар), `telegram` (тест-отправка, лог доставок, скрытие dev-инструкций от учеников), `users` (сохранение `specialization`, `branch_id`), `profile` (обновление кеша `refreshMe()`), `settings` (удаление неиспользуемого поля формулы).

## 5. Тестирование
- Добавлены регрессионные тесты `tests/regression.test.ts`.
- Все 6 тестовых файлов (21 тест) пройдены, `npx tsc --noEmit` без ошибок, `npm run build` и live HTTP smoke проверены.
