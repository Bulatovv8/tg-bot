# Альтернатива: Deploy на Render

1. Залей проект на GitHub.
2. В Render создай PostgreSQL database.
3. Создай Web Service из GitHub repo.
4. Runtime: Docker.
5. Добавь Environment Variables:

```env
TELEGRAM_BOT_TOKEN=...
CLICKUP_API_TOKEN=...
CLICKUP_WORKSPACE_ID=...
CLICKUP_WEBHOOK_SECRET=...
DATABASE_URL=Internal Database URL из Render PostgreSQL
PORT=3000
WEBHOOK_BASE_URL=https://your-render-service.onrender.com
```

6. Health check path:

```text
/webhook/health
```

7. После деплоя создай ClickUp webhook:

```powershell
npm.cmd run register:webhook
```

Используй постоянную ссылку Render вместо ngrok.
