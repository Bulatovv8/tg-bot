# Что делать дальше

Проект уже подготовлен под ваши токены в файле `.env`.

## 1. Запуск

```bash
docker compose up --build
```

Проверка сервера:

```text
http://localhost:3000/webhook/health
```

## 2. Проверка Telegram

Откройте бота в Telegram и отправьте:

```text
/start
/connect
```

Через `/connect` выберите Workspace → Space → Folder/List. После выбора уведомления уже включены.

## 3. Подключение ClickUp webhook

В отдельном терминале запустите ngrok:

```bash
ngrok http 3000
```

Скопируйте HTTPS-ссылку и вставьте её в `.env`:

```env
WEBHOOK_BASE_URL=https://xxxx.ngrok-free.app
```

Узнайте Workspace ID:

```bash
npm install
npm run list:workspaces
```

Затем вставьте ID в `.env`:

```env
CLICKUP_WORKSPACE_ID=ваш_workspace_id
```

Создайте webhook:

```bash
npm run register:webhook
```

## 4. Тест

В ClickUp создайте задачу и сделайте её важной одним из способов:

- Priority: High или Urgent
- тег: important, notify или tg
- custom field: telegram_notify = true

После этого уведомление должно прийти в Telegram.
