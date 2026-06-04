# ClickUp → Telegram Bot

Бот отслеживает события в ClickUp и отправляет уведомления по **важным задачам** в Telegram-чаты.

---

## Возможности

- Приём webhook-событий от ClickUp (создание, изменение статуса, приоритета, дедлайна, исполнителя)
- Фильтрация по важности: приоритет High/Urgent, теги `important`/`notify`/`tg`, custom field `telegram_notify`
- Подключение нескольких Telegram-чатов к разным Space/Folder/List
- Команды управления подписками прямо из чата
- Защита от дублирующихся уведомлений (HMAC + хэш-кэш)
- Логирование всех входящих событий

---

## Быстрый старт (Docker)

### 1. Клонируйте репозиторий

```bash
git clone <repo-url>
cd clickup-tg-bot
```

### 2. Создайте `.env`

```bash
cp .env.example .env
```

Заполните значения:

| Переменная | Как получить |
|---|---|
| `TELEGRAM_BOT_TOKEN` | [@BotFather](https://t.me/BotFather) → /newbot |
| `CLICKUP_API_TOKEN` | ClickUp → Settings → Apps → API Token |
| `CLICKUP_WEBHOOK_SECRET` | Придумайте любую строку; используйте при создании webhook |
| `DATABASE_URL` | Уже настроен в docker-compose, менять не нужно |

### 3. Запустите

```bash
docker compose up -d
```

База данных будет автоматически инициализирована при первом запуске.

### 4. Зарегистрируйте webhook в ClickUp

ClickUp должен знать, куда слать события. Откройте ClickUp API и создайте webhook:

```
POST https://api.clickup.com/api/v2/team/{team_id}/webhook
Authorization: <your_api_token>

{
  "endpoint": "https://your-domain.com/webhook/clickup",
  "events": ["taskCreated","taskUpdated","taskStatusUpdated","taskPriorityUpdated","taskAssigneeUpdated","taskDueDateUpdated"],
  "secret": "<your_webhook_secret>"
}
```

> Для локальной разработки используйте [ngrok](https://ngrok.com): `ngrok http 3000`

---

## Команды бота

| Команда | Описание |
|---|---|
| `/start` | Справка и проверка подключения |
| `/connect` | Привязать чат к Space в ClickUp |
| `/watch` | Включить уведомления |
| `/unwatch` | Выключить уведомления |
| `/important` | Показать текущие важные задачи |
| `/task <id>` | Информация по конкретной задаче |

---

## Как работает фильтр важности

Задача считается важной, если **хотя бы одно** условие выполнено:

1. Приоритет задачи **High** или **Urgent**
2. У задачи есть тег `important`, `notify` или `tg`
3. Custom field `telegram_notify` имеет значение `true`

Правила хранятся в таблице `important_rules` и могут быть изменены без перезапуска бота.

---

## Структура проекта

```
src/
├── index.js                  # Точка входа: Express + Bot
├── bot/
│   ├── commands.js           # Все команды Telegram-бота
│   └── instance.js           # Синглтон экземпляра бота
├── clickup/
│   ├── api.js                # Клиент ClickUp API
│   └── webhook.js            # Обработка webhook-событий
├── db/
│   ├── migrate.js            # Миграции БД
│   └── pool.js               # Пул соединений PostgreSQL
├── filters/
│   └── importance.js         # Логика определения важности
├── notifications/
│   └── sender.js             # Форматирование и отправка сообщений
└── server/
    └── routes.js             # Express-роутер для webhook
```

---

## Локальная разработка (без Docker)

```bash
# Установите зависимости
npm install

# Создайте .env из примера
cp .env.example .env

# Запустите PostgreSQL локально и настройте DATABASE_URL

# Выполните миграции
npm run migrate

# Запустите в режиме разработки
npm run dev
```

---

## Эндпоинты

| Метод | URL | Назначение |
|---|---|---|
| POST | `/webhook/clickup` | Приём событий от ClickUp |
| GET | `/webhook/health` | Проверка работоспособности |
