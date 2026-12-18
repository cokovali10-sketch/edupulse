# Схема базы данных EduPulse

СУБД: **SQLite** через встроенный модуль Node.js `node:sqlite` (`DatabaseSync`).

- Файл по умолчанию: `.data/edupulse.db` (переопределяется `DATABASE_PATH`).
- `PRAGMA journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`.
- Миграции: `db/migrations/*.sql`, применяются по порядку и фиксируются в `schema_migrations`.
- Применить: `npm run db:migrate`; пересоздать с демо-данными: `npm run db:setup`.

---

## 1. Обзор связей

```
organizations 1─* branches
organizations 1─* users 1─1 students / teachers / parents
students *─* groups            (group_members)
parents  *─* students         (parent_student_relations)
groups  1─* schedules 1─1 sessions 1─* attendance
groups  1─* assignments 1─* assignment_submissions
users   1─* xp_transactions   (append-only)
students 1─1 portfolios 1─* portfolio_projects
students *─* achievements     (student_achievements)
users   1─* ai_conversations 1─* ai_messages
users   1─1 telegram_accounts
roles   *─* permissions        (role_permissions)
```

Все доменные таблицы содержат `org_id` (прямо или через родителя) и фильтруются по организации на уровне запросов.

---

## 2. Организации и люди

### `organizations`
Образовательный центр (тенант).

| Колонка | Тип | Примечание |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `name` | TEXT NOT NULL | Название |
| `slug` | TEXT NOT NULL UNIQUE | URL-идентификатор |
| `timezone` | TEXT NOT NULL | IANA, по умолчанию `UTC` |
| `settings` | TEXT NOT NULL | JSON настроек (центр, геймификация, уведомления, Telegram, AI) |
| `is_demo` | INTEGER NOT NULL | Демо-данные отделены от реальных |
| `created_at` | TEXT | ISO-8601 UTC |

### `branches`
Филиалы центра: `id`, `org_id → organizations`, `name`, `address`, `timezone`, `is_active`, `created_at`.

### `users`
Единая учётная запись для всех ролей.

| Колонка | Примечание |
| --- | --- |
| `id` | PK |
| `org_id → organizations` | NULL только у платформенного суперадмина |
| `branch_id → branches` | Может быть NULL |
| `email` | UNIQUE, логин |
| `password_hash` | bcrypt (10 раундов) |
| `full_name` | |
| `role` | CHECK: `SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT` |
| `phone`, `avatar_color` | |
| `is_active` | Пользователи не удаляются, а деактивируются |
| `last_login_at`, `created_at` | |

### `students`, `teachers`, `parents`
Профили 1:1 с `users` (`user_id` UNIQUE, `org_id NOT NULL`). У ученика есть `grade`, `birth_date`, `notes`; у преподавателя `specialization`, `bio`.

### `parent_student_relations`
Связь родителя и ребёнка: `parent_id`, `student_id`, `relation`, `UNIQUE (parent_id, student_id)`. Основа доступа родителя к данным.

---

## 3. Учебный процесс

### `courses`, `course_modules`, `lessons`
```
courses (org_id, title, description, level, color, is_published)
  └─ course_modules (course_id, title, order_index, xp_reward)
       └─ lessons (module_id, title, content, order_index, duration_min)
```
`module_completions` фиксирует прохождение модуля учеником: `UNIQUE (student_id, module_id)`.

### `groups`, `group_members`
```
groups (org_id, branch_id, course_id, teacher_id, name, capacity, is_active)
group_members (group_id, student_id, joined_at)  UNIQUE (group_id, student_id)
```
Группа связывает курс, преподавателя и учеников. На ней построены проверки доступа преподавателя.

### `schedules`
Конкретное занятие в расписании: `org_id`, `group_id`, `teacher_id`, `branch_id`, `title`, `room`, `starts_at`, `ends_at`, `status` (`PLANNED | CANCELLED | RESCHEDULED`), `created_by`. `CHECK (ends_at > starts_at)`.

### `sessions`
Открытый журнал занятия: `schedule_id` **UNIQUE** (одно занятие расписания → одна сессия), `group_id`, `teacher_id`, `starts_at`, `ends_at`, `topic`, `status` (`ONGOING | COMPLETED | CANCELLED`), `completed_at`.

### `attendance`
Отметка ученика на занятии: `session_id`, `student_id`, `status` (`PRESENT | ABSENT | LATE | EXCUSED`), `note`, `marked_by`, `marked_at`, `updated_at`, **UNIQUE (session_id, student_id)**.

### `assignments`, `assignment_submissions`
```
assignments (org_id, group_id, course_id, lesson_id, title, description, due_at, xp_reward, created_by, is_published)
assignment_submissions (assignment_id, student_id, content, link_url, status, score, feedback, submitted_at, reviewed_by, reviewed_at)
```
Статусы решения: `SUBMITTED | REVIEWED | RETURNED` (и черновик до сдачи). XP за проверку привязан к `(student_user, 'assignment', submission_id)`.

---

## 4. Геймификация

### `xp_transactions` — неизменяемый журнал XP

| Колонка | Примечание |
| --- | --- |
| `id` | PK |
| `org_id`, `user_id` | Кому начислено |
| `amount` | ≠ 0; отрицательные значения только у компенсаций |
| `reason` | Текст для пользователя |
| `source_type`, `source_id` | Ключ события: `attendance`, `assignment`, `project`, `achievement`, `manual`, `adjustment`, ... |
| `created_by` | Кто начислил |
| `created_at` | |
| `revoked_at`, `revoked_by` | Заполняются при отзыве; строка остаётся |
| `compensates_id → xp_transactions` | Ссылка компенсации на исходную запись |

Частичный уникальный индекс:
```sql
CREATE UNIQUE INDEX uq_xp_event_active
  ON xp_transactions(user_id, source_type, source_id)
  WHERE source_type NOT IN ('adjustment','manual','correction');
```

Инварианты:
- строки никогда не удаляются и не обновляются по сумме;
- баланс = `SUM(amount) WHERE revoked_at IS NULL AND compensates_id IS NULL`;
- повторное начисление за то же событие невозможно (проверка + индекс);
- после отзыва повторное начисление получает суффикс `#2`, `#3` — история сохраняется.

### `levels`, `level_history`
Настраиваемые уровни центра (`org_id`, `level`, `name`, `xp_required`, `UNIQUE (org_id, level)`) и история достигнутых уровней пользователя.

### `achievements`, `student_achievements`
Достижения: `code`, `name`, `description`, `icon`, `rarity` (`common | rare | epic | legendary`), `condition_type`, `condition_value`, `xp_reward`, `is_active`; выдача — `UNIQUE (student_id, achievement_id)`.

---

## 5. Портфолио

### `portfolios`
`student_id` UNIQUE, `slug` UNIQUE, `headline`, `bio`, `is_public`:
- `0` — приватно;
- `1` — одобрено и опубликовано;
- `2` — ожидает модерации.

### `portfolio_projects`
`portfolio_id`, `title`, `description`, `category`, ссылки (`github_url`, `demo_url`, `image_url`), `technologies`, `course_id`, `status` (`DRAFT | PUBLISHED`), `is_visible`.

Публичная выдача включает проект только при `portfolio.is_public = 1 AND project.status = 'PUBLISHED' AND project.is_visible = 1`.

---

## 6. AI, Telegram, уведомления

### `ai_conversations`, `ai_messages`
```
ai_conversations (org_id, user_id, title, created_at, updated_at)
ai_messages (conversation_id, role, content, tool_calls JSON, created_at)
```
Доступ к диалогу — только у `user_id`-владельца.

### `telegram_accounts`
`user_id` UNIQUE, `chat_id`, `username`, `is_active`, `created_at`.

### `telegram_link_codes`
Одноразовые коды привязки: `user_id`, `code` UNIQUE, `expires_at`, `used_at`.

### `telegram_updates`
Обработанные `update_id` (PK) — защита от повторной обработки webhook/polling.

### `notifications`
Единая очередь уведомлений:
- `channel`: `IN_APP | TELEGRAM`;
- `status`: `QUEUED | SENT | FAILED | READ`;
- `dedupe_key` UNIQUE — защита от дублей;
- `sent_at`, `read_at`, `error`.

---

## 7. Безопасность и служебные таблицы

### `roles`, `permissions`, `role_permissions`
```
roles (name UNIQUE, label)
permissions (code UNIQUE, description, group_name)
role_permissions (role_id, permission_id)  PRIMARY KEY (role_id, permission_id)
```
Матрица прав хранится в БД и кэшируется процессом; изменения применяются после сброса кэша.

### `audit_logs`
Неизменяемый журнал: `org_id`, `actor_id`, `actor_name`, `action`, `entity_type`, `entity_id`, `meta` (JSON), `ip`, `created_at`. Пишется на вход/выход, изменения посещаемости, XP, пользователей, прав, настроек, экспорт отчётов и т. п.

### `schema_migrations`
`name` PK, `applied_at` — какие SQL-миграции уже применены.

---

## 8. Индексы

Ключевые (полный список в `db/migrations/001_init.sql`):

```
idx_users_org_role          idx_students_org            idx_groups_org / idx_groups_teacher
idx_group_members_student   idx_schedules_org_start     idx_sessions_org_start
idx_attendance_student      idx_assignments_group       idx_submissions_student
idx_xp_user / idx_xp_org    uq_xp_event_active          idx_audit_org / idx_audit_entity
idx_notifications_user      idx_notifications_status    idx_ai_conv_user / idx_ai_messages_conv
idx_projects_portfolio      idx_parents_org             idx_psr_student
```

---

## 9. Резервное копирование

SQLite в WAL-режиме: корректная копия — либо через `sqlite3 .backup`, либо остановить приложение и скопировать `.db` вместе с `-wal`/`-shm` (или выполнить `PRAGMA wal_checkpoint(TRUNCATE)`). Подробнее в [DEPLOYMENT.md](DEPLOYMENT.md).
