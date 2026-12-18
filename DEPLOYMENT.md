# Развёртывание EduPulse

## 1. Требования

- **Node.js 24+** (используется встроенный `node:sqlite`).
- npm 10+.
- Постоянный диск для `.data/` (SQLite + секрет разработки).
- Linux/macOS/Windows. Примеры ниже для Linux; на Windows команды аналогичны (PowerShell).

Минимально достаточно одного процесса приложения и одного тома данных.

---

## 2. Переменные окружения

Скопируйте `.env.example` в `.env` и заполните нужное.

| Переменная | Обязательна | Назначение |
| --- | --- | --- |
| `APP_URL` | рекомендуется | Публичный адрес для ссылок и Telegram deep link |
| `AUTH_SECRET` | **да** в production | Секрет подписи JWT (48+ байт hex) |
| `DATABASE_PATH` | нет | Путь к SQLite, по умолчанию `.data/edupulse.db` |
| `TELEGRAM_BOT_TOKEN` | для бота | Токен от @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | для webhook | Секрет заголовка Telegram |
| `TELEGRAM_POLLING` | нет | `true` для long polling |
| `TELEGRAM_REMINDER_INTERVAL_MIN` | нет | Интервал напоминаний воркера |
| `AI_PROVIDER` | нет | `openai`, `openrouter`, `ollama` или `none` |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | для LLM | Параметры OpenAI-совместимого API |
| `AI_TEMPERATURE`, `AI_MAX_TOKENS` | нет | Параметры генерации |
| `RATE_LIMIT_PER_MIN` | нет | Лимит запросов на IP+маршрут |
| `CRON_SECRET` | рекомендуется | Доступ к `POST /api/telegram/process` по cron |
| `NODE_ENV` | да | `production` на сервере |

Сгенерировать секрет:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 3. Установка и запуск

```bash
git clone <repo> edupulse && cd edupulse
npm ci

cp .env.example .env
# отредактируйте .env (AUTH_SECRET, APP_URL, ...)

npm run db:migrate       # схема
# npm run db:seed        # демо-данные (не для production)
npm run build
npm run start            # http://0.0.0.0:3000
```

> В production не запускайте `db:setup`: он пересоздаёт базу и наполняет её демо-данными.

---

## 4. systemd (Linux)

`/etc/systemd/system/edupulse.service`:

```ini
[Unit]
Description=EduPulse
After=network.target

[Service]
Type=simple
User=edupulse
WorkingDirectory=/srv/edupulse
Environment=NODE_ENV=production
EnvironmentFile=/srv/edupulse/.env
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now edupulse
sudo journalctl -u edupulse -f
```

### Telegram-воркер (если polling)

```ini
[Unit]
Description=EduPulse Telegram bot
After=network.target edupulse.service

[Service]
Type=simple
User=edupulse
WorkingDirectory=/srv/edupulse
EnvironmentFile=/srv/edupulse/.env
ExecStart=/usr/bin/npm run telegram
Restart=always
```

Не запускайте polling и webhook одновременно.

---

## 5. Reverse proxy (nginx)

```nginx
server {
  listen 443 ssl http2;
  server_name edupulse.example.com;

  ssl_certificate     /etc/letsencrypt/live/edupulse.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/edupulse.example.com/privkey.pem;

  client_max_body_size 10m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

HTTPS обязателен в production: cookie сессии выставляется с флагом `Secure`.

---

## 6. Telegram

1. `@BotFather` → `/newbot` → токен.
2. `TELEGRAM_BOT_TOKEN=...` в `.env`.
3. **Polling** (проще для одного сервера):
   ```env
   TELEGRAM_POLLING=true
   ```
   запустить `npm run telegram`.
4. **Webhook** (рекомендуется в production):
   ```bash
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://edupulse.example.com/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>"
   ```
   Значение `TELEGRAM_WEBHOOK_SECRET` должно совпадать с `secret_token`.
5. Привязка пользователей: раздел «Telegram» в кабинете → код → `/start link_КОД` боту.

Очередь уведомлений можно обрабатывать по cron:

```bash
curl -X POST -H "x-cron-secret: $CRON_SECRET" https://edupulse.example.com/api/telegram/process
```

---

## 7. AI-провайдер

```env
AI_PROVIDER=openai
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=sk-...
AI_MODEL=gpt-4o-mini
```

Для OpenRouter: `AI_BASE_URL=https://openrouter.ai/api/v1`.
Для локальной Ollama: `AI_PROVIDER=ollama`, `AI_BASE_URL=http://localhost:11434/v1`, `AI_MODEL=llama3.1`.

Без ключа приложение работает в grounded-режиме (ответы по данным центра без внешней модели). Проверка: `GET /api/ai/status`.

---

## 8. Данные и резервные копии

SQLite в WAL-режиме. Корректная копия:

```bash
# вариант 1: sqlite3 (предпочтительно)
sqlite3 /srv/edupulse/.data/edupulse.db ".backup '/backup/edupulse-$(date +%F).db'"

# вариант 2: остановить приложение и скопировать .db (+ -wal/-shm)
sudo systemctl stop edupulse
cp .data/edupulse.db* /backup/
sudo systemctl start edupulse
```

Восстановление: остановить приложение, заменить файл базы, запустить (миграции применятся при старте запроса; при необходимости `npm run db:migrate`).

---

## 9. Обновление

```bash
git pull
npm ci
npm run db:migrate
npm run build
sudo systemctl restart edupulse
```

Миграции идемпотентны и применяются по одной, уже применённые пропускаются (`schema_migrations`).

---

## 10. Мониторинг и проверка

- `GET /` и `GET /login` — 200.
- `GET /api/auth/me` без cookie → 401.
- `GET /api/ai/status` после входа.
- Логи процесса (`journalctl` / файл).
- Проверка входа демо-пользователем (если демо-данные оставлены).

---

## 11. Troubleshooting

| Проблема | Причина / решение |
| --- | --- |
| `EPERM ... edupulse.db` | База занята запущенным процессом. Остановите приложение перед `db:reset`. |
| `Cannot find module 'node:sqlite'` | Node.js старше 24. Обновите Node. |
| Вход не сохраняется по HTTP | В production cookie `Secure`; используйте HTTPS или `NODE_ENV=development` локально. |
| Порт занят | `PORT`/другой порт: `npx next start -p 3001`. |
| Telegram не отправляет | Нет `TELEGRAM_BOT_TOKEN`, пользователь не привязан, очередь не обработана (`/api/telegram/process`). |
| AI отвечает «grounded» | Не заданы `AI_API_KEY`/`AI_MODEL`/`AI_PROVIDER`. |
| Webhook 403 | Не задан `TELEGRAM_WEBHOOK_SECRET`. |
| Пустые графики после переноса | Проверьте `DATABASE_PATH`; база лежит не там. |

---

## 12. Масштабирование

Текущая архитектура рассчитана на **один инстанс** приложения с SQLite. Для высоких нагрузок:

- вынести rate limit и очередь в общий store;
- заменить SQLite на PostgreSQL (слой `src/lib/db.ts` централизует доступ);
- вынести Telegram-воркер в отдельный процесс (уже поддерживается);
- статика кэшируется Next.js; длительные операции (экспорт) выполняются по запросу.
