# Архитектура EduPulse

## 1. Цели и принципы

EduPulse — монолитное full-stack приложение на Next.js (App Router) с SQLite. Архитектура оптимизирована под:

1. **Один процесс, ноль внешних зависимостей** для запуска: нужен только Node.js 24+.
2. **Мультиарендность**: данные каждого образовательного центра изолированы.
3. **Серверная авторизация**: UI скрывает кнопки, но окончательное решение принимает сервер на каждом запросе.
4. **Доменная логика в библиотеках**, а не в route handler-ах: обработчики тонкие, логика переиспользуется API, AI-инструментами, ботом и тестами.
5. **Аудит и воспроизводимость**: критичные изменения (посещаемость, XP, права, пользователи) пишутся в неизменяемый журнал.

---

## 2. Общая схема

```
┌──────────────────────────── Браузер ────────────────────────────┐
│  Next.js App Router (React 19)                                   │
│  (app)/*  личные кабинеты   |   /p/[slug] публичное портфолио    │
│  клиентские компоненты → fetch("/api/...")                        │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HttpOnly cookie (JWT)
┌───────────────────────────────▼─────────────────────────────────┐
│ Next.js Route Handlers  (src/app/api/**)                         │
│   route(options, handler)  ← src/lib/api.ts                       │
│   rate limit → Origin/CSRF → JWT → RBAC → handler                 │
└───────┬───────────────────┬───────────────────┬─────────────────┘
        │                   │                   │
┌───────▼────────┐  ┌───────▼────────┐  ┌───────▼────────────────┐
│ Доменные libs  │  │ AI subsystem    │  │ Telegram subsystem     │
│ access,        │  │ tools + provider│  │ api, queue, bot worker │
│ attendance,    │  │ + assistant     │  │ webhook                │
│ gamification,  │  └───────┬─────────┘  └───────┬────────────────┘
│ reports, ...   │          │                     │
└───────┬────────┘          │ fetch (optional)    │ fetch Bot API
        │                   ▼                     ▼
┌───────▼────────────────────────────────────────────────────────┐
│ node:sqlite  DatabaseSync  →  .data/edupulse.db (WAL, FK ON)    │
│ db/migrations/*.sql, схема в schema_migrations                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Слои

### 3.1 `src/app/api/**/route.ts` — HTTP-слой
Тонкие обработчики: валидация тела через Zod, вызов доменной функции, возврат объекта.
Единый контракт ответа:

```json
{ "ok": true,  "data": { } }
{ "ok": false, "error": "Человекочитаемое сообщение" }
```

Все обёрнуты `route()`.

### 3.2 `src/lib/api.ts` — конвейер запроса

```
route({ permission, isPublic, limit }, handler)
  ├─ rate limit (IP + маршрут, in-memory)
  ├─ CSRF: Origin должен совпадать с Host для POST/PATCH/PUT/DELETE
  ├─ аутентификация: cookie edupulse_session → JWT HS256 → пользователь из БД
  ├─ проверка is_active
  ├─ RBAC: roleHasPermission(role, permission)
  ├─ контекст: { user, params, ip, orgId }
  └─ handler()
       ├─ ok → 200 { ok: true, data }
       └─ ApiError → { ok: false, error } с нужным статусом
```

Хелперы: `readJson`, `validate(schema, body)`, `badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `pageParams`.

### 3.3 `src/lib/*` — доменный слой

| Модуль | Ответственность |
| --- | --- |
| `db.ts` | Единственное подключение SQLite, `all/get/run/insert/exec/tx`, миграции |
| `auth.ts` | bcrypt-хэши, JWT-сессии, cookie, загрузка пользователя |
| `rbac.ts` | Коды прав, матрица ролей по умолчанию, кэш матрицы из БД |
| `access.ts` | Объектовые проверки: ученик, группа, преподаватель, занятие |
| `session.ts` | Детали занятия, состав группы, XP-правила |
| `attendance.ts` | Отметки, синхронизация XP, уведомления родителям, завершение |
| `gamification.ts` | XP-журнал, уровни, достижения, идемпотентность, отзыв |
| `settings.ts` | Настройки центра (merge с дефолтами), уровни |
| `notifications.ts` | In-app уведомления + очередь Telegram |
| `telegram-api.ts` | Bot API через fetch, атомарный захват очереди |
| `telegram-bot.ts` | Команды бота, обработка updates |
| `ai/tools.ts` | Разрешённые инструменты AI и их серверные проверки |
| `ai/provider.ts` | Провайдер LLM (OpenAI-совместимый) или grounded |
| `ai/assistant.ts` | Оркестрация диалога, tool-calling, grounded-интенты |
| `dashboard.ts`, `queries.ts` | Агрегаты для кабинетов |
| `schedule.ts` | Конфликты расписания, уведомления об изменениях |
| `portfolio.ts` | Публичные данные портфолио, синхронизация XP проектов |
| `reports.ts` | Область отчёта, агрегаты, таблицы экспорта |
| `audit.ts` | Запись в `audit_logs` (никогда не ломает основной сценарий) |
| `time.ts`, `tz.ts` | Работа с датами и часовыми поясами |

---

## 4. Мультиарендность и доступ

```
SUPER_ADMIN  платформа: видит все центры; глобальные настройки
ADMIN        один центр: пользователи, группы, настройки, отчёты
TEACHER      свои группы → свои ученики и занятия
STUDENT      только собственные данные
PARENT       только привязанные дети
```

Правила, которые соблюдаются везде:

- Каждая запись домена содержит `org_id`; выборки фильтруются по нему.
- Для объектов используются `assertStudentAccess`, `assertGroupAccess`, `assertSessionAccess`, `assertTeacherAccess` — они проверяют и организацию, и связь с пользователем (IDOR).
- Родитель видит ребёнка только через `parent_student_relations`.
- Преподаватель видит ученика только если тот состоит в его группе.
- Портфолио: владелец — ученик; родитель не может редактировать; модерация — `portfolio.moderate`.
- AI-инструменты вызывают те же `access`-функции, что и API.
- `SUPER_ADMIN` не ограничен организацией; `ADMIN` всегда ограничен своей.

### Роли и права
- Код прав: `PERMISSIONS` в `rbac.ts`; дефолтная матрица `DEFAULT_ROLE_PERMISSIONS`.
- Матрица хранится в `roles / permissions / role_permissions`, кэшируется в памяти и сбрасывается `invalidateRbacCache()`.
- Матрица глобальная; изменять её может только `SUPER_ADMIN` (защита от влияния одного центра на другие).
- `SUPER_ADMIN` всегда имеет все права. Для `ADMIN` нельзя отнять `users.manage`, `settings.manage`, `rbac.manage`.

---

## 5. Геймификация

XP-журнал `xp_transactions`:

```
id | org_id | user_id | amount | reason | source_type | source_id
   | created_by | created_at | revoked_at | revoked_by | compensates_id
```

- `awardXp()` проверяет активную запись по `(user_id, source_type, source_id)`.
- Повтор события → `{ awarded: false, duplicate: true }`, новых строк нет.
- Если событие было отозвано и начислено снова, ключ получает суффикс `#2`, `#3` — история сохраняется.
- `revokeXp()` ставит `revoked_at` и вставляет компенсирующую строку с `compensates_id`; баланс считается суммой без отозванных и без компенсаций.
- Баланс: `SUM(amount) WHERE revoked_at IS NULL AND compensates_id IS NULL`.
- Достижения оцениваются после начислений; XP за достижения также проходит через журнал.

---

## 6. AI-подсистема

```
POST /api/ai/chat
   → assistant.chat(user, message)
       → provider (LLM)  ── tool calls ──► tools.ts ──► access.ts ──► БД
       │        │
       │        └─ нет ключа/ошибка → grounded-режим (те же tools)
       → ai_conversations / ai_messages (роль, контент, tool_calls JSON)
```

- Модель никогда не получает SQL или прямой доступ к БД.
- Каждый инструмент проверяет права и возвращает только разрешённые данные.
- История доступна только владельцу диалога; удаление владельцем.
- Ключи API читаются на сервере из ENV и не попадают в клиент.

---

## 7. Telegram-подсистема

```
событие → notifyUser() → notifications (IN_APP + TELEGRAM QUEUED)
                              │
        webhook /api/telegram/webhook (secret header)
        или long polling bot/index.ts (npm run telegram)
                              │
                    атомарный захват QUEUED-строки
                              │
                    Telegram Bot API (fetch)
                     └─ SENT / FAILED (с ошибкой)
```

`POST /api/telegram/process` позволяет обработать очередь по cron с `x-cron-secret` или администратором. Без токена отправка пропускается, строки остаются в очереди.

---

## 8. Frontend

- `src/app/(app)/layout.tsx` → `AppShell`: боковая навигация с проверкой прав, мобильное меню, уведомления, тема, профиль.
- Сессия: `useMe()` (`src/lib/me.ts`) — кэш `/api/auth/me`, `can(permission)`.
- Данные: `useApi` + `api`-клиент (`src/lib/client.ts`), единая обработка ошибок и 401.
- UI-кит: `src/components/ui.tsx` (кнопки, карточки, таблицы, модалки, табы, бейджи, скелетоны).
- Графики: Recharts в `src/components/charts.tsx`.
- Стили: Tailwind + CSS-переменные в `globals.css`; тёмная/светлая темы, glassmorphism, `prefers-reduced-motion`.
- Все страницы кабинета клиентские и работают через API; публичные страницы (`/`, `/login`, `/p/[slug]`) рендерятся сервером.

---

## 9. Ошибки и устойчивость

- Ожидаемые ошибки → `ApiError(status, message)` → `{ ok: false, error }`.
- Неожиданные → лог сервера + 500 с нейтральным сообщением (без stack trace клиенту).
- Аудит и Telegram-уведомления не должны ломать основной сценарий: ошибки логируются.
- Транзакции: `tx()` с вложенными savepoint-ами для составных операций (посещаемость, XP, RBAC).

---

## 10. Тестирование

| Уровень | Инструмент | Что покрывает |
| --- | --- | --- |
| Unit/integration | Vitest | XP-журнал (идемпотентность, компенсация), посещаемость (XP, уведомления, аудит), RBAC и изоляция, портфолио/приватность, auth |
| API smoke | Node-скрипт по HTTP | Вход всеми ролями, CRUD, посещаемость, задания, XP, портфолио-модерация, AI, Telegram, RBAC, cross-org, CSRF, экспорт CSV/XLSX |
| Сборка | `tsc --noEmit`, `next build` | Типы и production-сборка |

Каждый тестовый файл Vitest работает со своей временной базой (`DATABASE_PATH` + `db/migrations`), поэтому тесты не трогают демо-данные и независимы друг от друга.

---

## 11. Точки расширения

- Новый домен: `db/migrations/00X_*.sql` → `src/lib/<domain>.ts` → `src/app/api/<domain>/route.ts` → страница → тест.
- Новое право: `PERMISSIONS` в `rbac.ts` + использование в `route({ permission })`.
- Новый AI-инструмент: функция в `ai/tools.ts` с проверкой доступа и регистрацией в `TOOL_DEFINITIONS`.
- Новый провайдер LLM: OpenAI-совместимый достаточно указать в ENV; иначе — ветка в `ai/provider.ts`.
