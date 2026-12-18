# API EduPulse

REST API на Next.js Route Handlers. Все маршруты находятся под `/api`.

## 1. Общие правила

### Формат
- JSON, `Content-Type: application/json` (кроме экспорта файлов и webhook).
- Даты — ISO-8601 UTC (`2026-09-01T09:00:00.000Z`).

### Конверт ответа

```json
{ "ok": true, "data": { } }
{ "ok": false, "error": "Человекочитаемое сообщение" }
```

### Коды ответов
| Код | Значение |
| --- | --- |
| `200` | Успех |
| `400` | Ошибка валидации / бизнес-правила |
| `401` | Нет сессии или она истекла |
| `403` | Нет права / доступ к чужому объекту / CSRF |
| `404` | Объект не найден или скрыт от пользователя |
| `409` | Конфликт (дубликат, занятое время и т. п.) |
| `429` | Превышен rate limit или попытки входа |
| `500` | Внутренняя ошибка |

### Аутентификация
JWT в HttpOnly cookie `edupulse_session` (HS256, 7 дней, `SameSite=Lax`, `Secure` в production). Выдаётся `POST /api/auth/login`. Header `Authorization` не используется.

### CSRF
Для `POST/PATCH/PUT/DELETE` при наличии заголовка `Origin` он должен совпадать с `Host`. Браузерные запросы с чужого сайта отклоняются с `403`.

### Rate limit
Скользящее окно в памяти процесса: по умолчанию 120 запросов/мин на IP+маршрут (`RATE_LIMIT_PER_MIN`), вход — 20/мин на IP.

### Права
Каждый маршрут требует право RBAC (указано в таблицах). Права проверяются на сервере; `SUPER_ADMIN` имеет все. Помимо права, объектные проверки ограничивают данные своей организацией/группой/детьми.

### Пагинация
Параметры `page` (с 1) и `size` (по умолчанию 20, максимум 100). Ответ списка:
```json
{ "items": [], "total": 0, "page": 1, "size": 20 }
```

---

## 2. Аутентификация и профиль

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | публично | Вход `{email, password}`; ставит cookie |
| POST | `/api/auth/logout` | сессия | Выход, очищает cookie |
| GET | `/api/auth/me` | сессия | Пользователь, организация, права, непрочитанные |
| GET | `/api/profile` | сессия | Профиль, контакты, роли-специфичные данные |
| PATCH | `/api/profile` | сессия | `{fullName?, phone?, currentPassword?, newPassword?}` |

Пример входа:
```http
POST /api/auth/login
{ "email": "admin@edupulse.demo", "password": "Demo1234!" }
→ 200 { "ok": true, "data": { "id": 2, "role": "ADMIN", "name": "..." } }
Set-Cookie: edupulse_session=...; HttpOnly; SameSite=Lax; Path=/
```

`GET /api/auth/me` → `{ user, org, permissions, unread, studentId, portfolioSlug, features }`.

---

## 3. Дашборд, настройки, организации

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET | `/api/dashboard` | `dashboard.view` | Метрики, графики, ближайшие занятия, топ учеников |
| GET | `/api/settings` | `dashboard.view` | Настройки центра, уровни, филиалы, матрица прав |
| PATCH | `/api/settings` | `settings.manage` | Секции `center`, `gamification`, `notifications`, `telegram`, `ai` (строгая схема) |
| PUT | `/api/settings` | `settings.manage` | `{name, timezone}` организации |
| GET | `/api/organizations` | `users.manage` + SUPER_ADMIN | Список центров с количеством пользователей |
| POST | `/api/organizations` | `users.manage` + SUPER_ADMIN | Создать центр + администратора |
| PATCH | `/api/organizations/[id]` | `users.manage` + SUPER_ADMIN | `{name?, timezone?, isDemo?}` |

`PATCH /api/settings` принимает только известные секции, например:
```json
{ "gamification": { "attendanceXp": { "PRESENT": 10 } } }
```

---

## 4. Пользователи, преподаватели, ученики, группы

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/POST | `/api/users` | `users.manage` | Список (`query`, `role`, `page`, `size`) / создание |
| GET/PATCH/DELETE | `/api/users/[id]` | `users.manage` | Профиль / изменение / деактивация |
| GET/POST | `/api/teachers` | `teachers.view` / `teachers.manage` | Преподаватели |
| GET/PATCH/DELETE | `/api/teachers/[id]` | `teachers.view` / `teachers.manage` | Один преподаватель |
| GET/POST | `/api/students` | `students.view` / `students.manage` | Ученики (скоуп по роли) |
| GET/PATCH/DELETE | `/api/students/[id]` | `students.view` / `students.manage` | Ученик, прогресс, посещаемость |
| POST/DELETE | `/api/students/[id]/groups` | `students.manage` | Зачислить/убрать из группы |
| POST/DELETE | `/api/students/[id]/parents` | `students.manage` | Привязать/отвязать родителя |
| GET/POST | `/api/groups` | `groups.view` / `groups.manage` | Группы |
| GET/PATCH/DELETE | `/api/groups/[id]` | `groups.view` / `groups.manage` | Группа, состав, задания |
| POST/DELETE | `/api/groups/[id]/members` | `groups.view` | Добавить/удалить ученика |

Создание пользователя:
```json
POST /api/users
{ "fullName": "Иванов Иван", "email": "ivan@center.ru", "password": "Welcome2026!",
  "role": "STUDENT", "grade": "8 класс", "branchId": 1 }
```
Роль `ADMIN` может создать только `SUPER_ADMIN`. Ученику автоматически создаётся портфолио.

---

## 5. Курсы, модули, уроки, расписание

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/POST | `/api/courses` | `courses.view` / `courses.manage` | Курсы |
| GET/PATCH/DELETE | `/api/courses/[id]` | `courses.view` / `courses.manage` | Курс с модулями |
| POST/PATCH | `/api/courses/[id]/modules` | `courses.manage` | Создать/изменить модуль |
| PATCH/DELETE | `/api/modules/[id]` | `courses.manage` | Модуль |
| POST | `/api/modules/[id]/lessons` | `courses.manage` | Создать урок |
| POST | `/api/modules/[id]/complete` | `xp.award` | Завершить модуль учеником, начислить XP |
| PATCH/DELETE | `/api/lessons/[id]` | `courses.manage` | Урок |
| GET/POST | `/api/schedule` | `schedule.view` / `schedule.manage` | Расписание (фильтры по группе, датам) |
| PATCH/DELETE | `/api/schedule/[id]` | `schedule.manage` | Перенос/отмена/удаление |

Создание занятия проверяет конфликты по времени и уведомляет участников.

---

## 6. Посещаемость и занятия

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET | `/api/attendance` | `attendance.view` | История: сотрудники — занятия, ученик/родитель — своя/детей |
| POST | `/api/sessions/start` | `attendance.mark` | `{scheduleId}` → открыть/создать занятие, вернуть состав |
| GET | `/api/sessions/[id]` | `attendance.view` | Детали занятия и отметки |
| POST | `/api/sessions/[id]/attendance` | `attendance.mark` | Сохранить отметки |
| POST | `/api/sessions/[id]/complete` | `attendance.mark` | Завершить занятие |

```json
POST /api/sessions/12/attendance
{ "marks": [
  { "studentId": 3, "status": "PRESENT" },
  { "studentId": 4, "status": "LATE", "note": "Опоздал на 10 минут" }
] }
→ { "results": [ { "studentId": 3, "status": "PRESENT", "previous": null,
                    "xpAwarded": 10, "xpRevoked": false } ] }
```

Правила: статусы `PRESENT | ABSENT | LATE | EXCUSED`; XP начисляется один раз за отметку; смена статуса синхронизирует журнал XP; после завершения занятия правки возможны только с `attendance.correct` и пишутся в аудит; при `ABSENT` родители получают уведомление.

---

## 7. Задания и решения

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/POST | `/api/assignments` | `assignments.view` / `assignments.manage` | Задания |
| GET/PATCH/DELETE | `/api/assignments/[id]` | `assignments.view` / `assignments.manage` | Задание и решения |
| POST | `/api/assignments/[id]/submit` | `assignments.submit` | Сдать/обновить решение |
| POST | `/api/submissions/[id]/review` | `assignments.review` | `{status: "REVIEWED"|"RETURNED", score?, feedback?}` |

Проверка: `REVIEWED` начисляет XP один раз; повторная проверка не начисляет; `RETURNED` отзывает XP компенсирующей записью. Преподаватель может проверять только задания своих групп.

---

## 8. Геймификация

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET | `/api/achievements` | `achievements.view` | Каталог, полученные, статистика |
| POST | `/api/achievements` | `achievements.manage` | Создать достижение |
| PATCH/DELETE | `/api/achievements/[id]` | `achievements.manage` | Изменить/удалить |
| GET | `/api/xp/ledger` | `xp.view` | Журнал XP (`studentId`, `page`, `size`) |
| POST | `/api/xp/award` | `xp.award` | `{studentId, amount, reason}` |
| POST | `/api/xp/revoke` | `xp.adjust` | `{transactionId}` → компенсирующая запись |
| GET | `/api/leaderboard` | `leaderboard.view` | `?scope=center|group|course&id=` |
| GET/PUT | `/api/levels` | `dashboard.view` / `settings.manage` | Уровни / формула |

```json
POST /api/xp/award
{ "studentId": 3, "amount": 25, "reason": "Победа в хакатоне" }
→ { "awarded": true, "duplicate": false, "txId": 341, "balance": 780, "levelUp": null }

POST /api/xp/revoke
{ "transactionId": 341 }
→ { "revokedId": 341, "compensatingId": 342, "balance": 755 }
```

---

## 9. Портфолио

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/PATCH | `/api/portfolio` | `portfolio.manageOwn` | Своё портфолио / публикация, модерация (staff) |
| GET | `/api/portfolio/moderation` | `portfolio.moderate` | Очередь на модерацию |
| POST | `/api/portfolio/projects` | `portfolio.manageOwn` | Добавить проект |
| PATCH/DELETE | `/api/portfolio/projects/[id]` | `portfolio.manageOwn` | Изменить/удалить свой проект |
| GET | `/api/public/portfolio/[slug]` | публично | Только одобренные данные |

`PATCH /api/portfolio` для ученика: `{headline?, bio?, isPublic?}` (`isPublic: true` → на модерацию, `false` → снять). Для администратора: `{studentId, moderation: "approve"|"reject"|"unpublish"}`.

Публичная страница `/p/[slug]` показывает имя + первую букву фамилии, проекты `PUBLISHED` и видимые, достижения и уровень. Приватное/ожидающее портфолио → `404`.

---

## 10. Отчёты

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET | `/api/reports/overview` | `reports.view` | `?from&to&groupId?` — сводка, тренды, группы, ученики, преподаватели |
| GET | `/api/reports/export` | `reports.export` | `?type=attendance|students|xp|teachers|groups&format=csv|xlsx&from&to&groupId?` |

- CSV: UTF-8 BOM, разделитель `;`, CRLF, защита от формул (`=`, `+`, `-`, `@`).
- XLSX: exceljs.
- Экспорт пишется в аудит.
- Преподаватель видит только свои группы; попытка указать чужую группу → `403`.

---

## 11. AI-помощник

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET | `/api/ai/status` | `ai.use` | `{provider, model, external, enabled, note}` |
| POST | `/api/ai/chat` | `ai.use` | Сообщение в диалог |
| GET | `/api/ai/conversations` | `ai.use` | Свои диалоги с сообщениями |
| GET/DELETE | `/api/ai/conversations/[id]` | `ai.use` | Один диалог / удаление |

```json
POST /api/ai/chat
{ "conversationId": 7, "message": "Какая у меня посещаемость в этом месяце?" }

→ {
  "conversationId": 7,
  "title": "Посещаемость за месяц",
  "reply": "У вас 8 занятий: 6 посещено, 2 пропуска...",
  "toolCalls": [ { "name": "get_attendance", "args": {}, "ok": true } ],
  "provider": "grounded",
  "model": "edupulse-grounded"
}
```

Инструменты: `get_student_profile`, `get_student_progress`, `get_attendance`, `get_schedule`, `get_group_information`, `get_course_information`, `get_assignments`, `get_achievements`, `get_center_rules`. Каждый проверяет права; сырой SQL модели недоступен. История доступна только владельцу.

---

## 12. Telegram

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/POST/DELETE | `/api/telegram/link` | `telegram.link` | Статус / код привязки / отвязка |
| POST | `/api/telegram/process` | `x-cron-secret` или staff | Отправить очередь |
| POST | `/api/telegram/webhook` | секрет Telegram | Webhook обновлений |

`POST /api/telegram/link` → `{code, expiresAt, deepLink, botUsername, configured}`.
`POST /api/telegram/process` → `{configured, queuedReminders, sent, failed, skipped}`.
Webhook без настроенного `TELEGRAM_WEBHOOK_SECRET` → `403`; с неверным заголовком `X-Telegram-Bot-Api-Secret-Token` → `401`.

---

## 13. Уведомления, аудит, RBAC, филиалы

| Метод | Путь | Право | Описание |
| --- | --- | --- | --- |
| GET/POST | `/api/notifications` | `notifications.view` | Список (`limit`) / отметить прочитанными |
| GET | `/api/audit` | `audit.view` | Журнал: `page`, `size`, `action`, `entity` |
| GET/PUT | `/api/rbac` | `users.manage` | Матрица ролей / изменение (PUT только `SUPER_ADMIN`) |
| GET/POST | `/api/branches` | `dashboard.view` / `settings.manage` | Филиалы |
| PATCH/DELETE | `/api/branches/[id]` | `settings.manage` | Филиал (нельзя удалить используемый) |

`GET /api/audit` → `{items: [{id, actor_name, action, entity_type, entity_id, meta, ip, created_at}], total, page, size, actions}`.

`GET /api/rbac` → `{roles, matrix, permissions}`. `PUT /api/rbac` → `{role, permissions[]}` (только роли `ADMIN|TEACHER|STUDENT|PARENT`; `SUPER_ADMIN` неизменяем).

---

## 14. Полный список маршрутов

```
/api/achievements                 GET POST
/api/achievements/[id]            PATCH DELETE
/api/ai/chat                      POST
/api/ai/conversations             GET
/api/ai/conversations/[id]        GET DELETE
/api/ai/status                    GET
/api/assignments                  GET POST
/api/assignments/[id]             GET PATCH DELETE
/api/assignments/[id]/submit      POST
/api/attendance                   GET
/api/audit                        GET
/api/auth/login                   POST
/api/auth/logout                  POST
/api/auth/me                      GET
/api/branches                     GET POST
/api/branches/[id]                PATCH DELETE
/api/courses                      GET POST
/api/courses/[id]                 GET PATCH DELETE
/api/courses/[id]/modules         POST PATCH
/api/dashboard                    GET
/api/groups                       GET POST
/api/groups/[id]                  GET PATCH DELETE
/api/groups/[id]/members          POST DELETE
/api/leaderboard                  GET
/api/lessons/[id]                 PATCH DELETE
/api/levels                       GET PUT
/api/modules/[id]                 PATCH DELETE
/api/modules/[id]/complete        POST
/api/modules/[id]/lessons         POST
/api/notifications                GET POST
/api/organizations                GET POST
/api/organizations/[id]           PATCH
/api/portfolio                    GET PATCH
/api/portfolio/moderation         GET
/api/portfolio/projects           POST
/api/portfolio/projects/[id]      PATCH DELETE
/api/profile                      GET PATCH
/api/public/portfolio/[slug]      GET
/api/rbac                         GET PUT
/api/reports/export               GET
/api/reports/overview             GET
/api/schedule                     GET POST
/api/schedule/[id]                PATCH DELETE
/api/sessions/[id]                GET
/api/sessions/[id]/attendance     POST
/api/sessions/[id]/complete       POST
/api/sessions/start               POST
/api/settings                     GET PATCH PUT
/api/students                     GET POST
/api/students/[id]                GET PATCH DELETE
/api/students/[id]/groups         POST DELETE
/api/students/[id]/parents        POST DELETE
/api/submissions/[id]/review      POST
/api/teachers                     GET POST
/api/teachers/[id]                GET PATCH DELETE
/api/telegram/link                GET POST DELETE
/api/telegram/process             POST
/api/telegram/webhook             POST
/api/users                        GET POST
/api/users/[id]                   GET PATCH DELETE
/api/xp/award                     POST
/api/xp/ledger                    GET
/api/xp/revoke                    POST
```
