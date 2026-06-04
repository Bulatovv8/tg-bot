# Deploy 24/7 на Railway

Цель: бот работает не с твоего ноутбука, а на сервере 24/7.
После деплоя ngrok больше не нужен.

## 1. Что должно быть готово

- GitHub аккаунт
- Railway аккаунт
- Telegram Bot Token
- ClickUp API Token от Owner/Admin
- ClickUp Workspace ID
- ClickUp webhook secret: любая секретная строка

## 2. Залить проект на GitHub

1. Создай новый приватный репозиторий на GitHub.
2. Залей туда эту папку проекта.
3. Не заливай `.env` с реальными токенами.

## 3. Создать проект на Railway

1. Открой Railway.
2. New Project.
3. Deploy from GitHub repo.
4. Выбери репозиторий с ботом.
5. Railway увидит Dockerfile и соберет backend.

## 4. Добавить PostgreSQL

Внутри Railway project добавь новый сервис PostgreSQL.
Railway сам создаст переменные подключения к базе.

В сервисе бота нужно добавить переменную:

```env
DATABASE_URL=${{Postgres.DATABASE_URL}}
```

Название `Postgres` может отличаться. Выбери переменную DATABASE_URL из сервиса PostgreSQL через Railway variable reference.

## 5. Переменные окружения для сервиса бота

В сервисе бота открой Variables и добавь:

```env
TELEGRAM_BOT_TOKEN=токен_от_BotFather
CLICKUP_API_TOKEN=token_owner_admin_clickup
CLICKUP_WORKSPACE_ID=90181318686
CLICKUP_WEBHOOK_SECRET=my_clickup_secret_123
PORT=3000
DATABASE_URL=${{Postgres.DATABASE_URL}}
```

После первого deploy Railway даст публичный домен, например:

```text
https://clickup-tg-bot-production.up.railway.app
```

Добавь его тоже:

```env
WEBHOOK_BASE_URL=https://clickup-tg-bot-production.up.railway.app
```

## 6. Проверить сервер

Открой:

```text
https://your-railway-domain/webhook/health
```

Нормальный ответ:

```json
{"status":"ok"}
```

## 7. Создать ClickUp webhook

На локальном компьютере в `.env` поставь тот же `WEBHOOK_BASE_URL`, который дал Railway.
Потом выполни:

```powershell
npm.cmd run register:webhook
```

Если webhook создан, ClickUp будет слать события уже на сервер.

## 8. Telegram

В боте:

```text
/start
/connect
/watch
```

После этого создай важную задачу в ClickUp:

- Priority: High/Urgent
- или tag: important / notify / tg

Бот должен прислать уведомление.

## Важно по безопасности

После тестов перевыпусти токены, которые были отправлены в чат:

- Telegram Bot Token
- ClickUp API Token
- ngrok token
