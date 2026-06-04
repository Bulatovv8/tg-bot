const TelegramBot = require('node-telegram-bot-api');
const pool = require('../db/pool');
const {
  getTask,
  getTasksFromList,
  getWorkspaces,
  getSpaces,
  getFolders,
  getFolderLists,
  getSpaceLists,
} = require('../clickup/api');
const { isImportant } = require('../filters/importance');
const { setBotInstance } = require('./instance');

const PRIORITY_EMOJI = { urgent: '🔴', high: '🟠', normal: '🟡', low: '🔵' };

function createBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is missing');

  const bot = new TelegramBot(token, { polling: true });
  setBotInstance(bot);

  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id;
    await ensureChat(msg.chat);
    await bot.sendMessage(
      chatId,
      '👋 *ClickUp Notifier Bot*\n\n' +
        'Я отправляю уведомления только по важным задачам из ClickUp.\n\n' +
        '*Команды:*\n' +
        '/connect — подключить ClickUp источник\n' +
        '/watch — включить уведомления\n' +
        '/unwatch — выключить уведомления\n' +
        '/important — показать важные задачи\n' +
        '/task <id> — информация по задаче',
      { parse_mode: 'Markdown' }
    );
  });

  bot.onText(/\/connect/, async (msg) => {
    const chatId = msg.chat.id;
    await ensureChat(msg.chat);

    try {
      const workspaces = await getWorkspaces();
      if (!workspaces.length) return bot.sendMessage(chatId, '⚠️ Рабочие пространства ClickUp не найдены.');

      await bot.sendMessage(chatId, '🔗 Выберите Workspace:', {
        reply_markup: {
          inline_keyboard: workspaces.map((ws) => [
            { text: trimButton(ws.name), callback_data: `ws:${ws.id}` },
          ]),
        },
      });
    } catch (err) {
      await bot.sendMessage(chatId, `❌ ClickUp ошибка: ${err.message}`);
    }
  });

  bot.onText(/\/watch/, async (msg) => {
    const chatId = msg.chat.id;
    const { rows } = await pool.query(
      `SELECT c.label FROM subscriptions s
       JOIN clickup_connections c ON s.connection_id = c.id
       WHERE s.chat_id = $1`,
      [chatId]
    );

    if (!rows.length) return bot.sendMessage(chatId, '⚠️ Сначала подключите источник через /connect');

    await pool.query('UPDATE subscriptions SET is_active = true WHERE chat_id = $1', [chatId]);
    const labels = rows.map((r) => `• ${r.label}`).join('\n');
    await bot.sendMessage(chatId, `✅ Уведомления включены:\n${labels}`);
  });

  bot.onText(/\/unwatch/, async (msg) => {
    await pool.query('UPDATE subscriptions SET is_active = false WHERE chat_id = $1', [msg.chat.id]);
    await bot.sendMessage(msg.chat.id, '🔕 Уведомления отключены для этого чата.');
  });

  bot.onText(/\/important/, async (msg) => {
    const chatId = msg.chat.id;
    try {
      const listIds = await getSubscribedListIds(chatId);
      if (!listIds.length) return bot.sendMessage(chatId, '⚠️ Нет активных подписок. Используйте /connect');

      const importantTasks = [];
      for (const listId of listIds) {
        const tasks = await getTasksFromList(listId);
        for (const task of tasks) {
          if (await isImportant(task)) importantTasks.push(task);
        }
      }

      if (!importantTasks.length) return bot.sendMessage(chatId, '✅ Важных открытых задач нет.');

      const lines = importantTasks.slice(0, 15).map((task) => {
        const priority = task.priority?.priority || 'normal';
        const emoji = PRIORITY_EMOJI[priority] || '⚪';
        return `${emoji} [${escapeMarkdown(task.name)}](${task.url})`;
      });

      await bot.sendMessage(chatId, `📋 *Важные задачи:*\n\n${lines.join('\n')}`, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });
    } catch (err) {
      await bot.sendMessage(chatId, `❌ Ошибка: ${err.message}`);
    }
  });

  bot.onText(/\/task (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const taskId = match[1].trim();

    try {
      const task = await getTask(taskId);
      const priority = task.priority?.priority || 'normal';
      const emoji = PRIORITY_EMOJI[priority] || '⚪';
      const assignees = (task.assignees || []).map((a) => a.username).join(', ') || '—';
      const dueDate = task.due_date ? new Date(Number(task.due_date)).toLocaleDateString('ru-RU') : '—';
      const important = (await isImportant(task)) ? '⭐ Важная' : 'Обычная';

      await bot.sendMessage(
        chatId,
        `📋 *${escapeMarkdown(task.name)}*\n\n` +
          `${emoji} Приоритет: ${escapeMarkdown(priority)}\n` +
          `🔘 Статус: ${escapeMarkdown(task.status?.status || '—')}\n` +
          `👤 Исполнитель: ${escapeMarkdown(assignees)}\n` +
          `📅 Дедлайн: ${dueDate}\n` +
          `🏷 Важность: ${important}\n` +
          `🔗 [Открыть задачу](${task.url})`,
        {
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: '📂 Открыть в ClickUp', url: task.url }]] },
        }
      );
    } catch (err) {
      await bot.sendMessage(chatId, `❌ Задача не найдена: ${err.message}`);
    }
  });

  bot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const messageId = query.message.message_id;
    const [type, ...parts] = query.data.split(':');

    try {
      if (type === 'ws') {
        const workspaceId = parts[0];
        const spaces = await getSpaces(workspaceId);
        return edit(query, `Workspace выбран. Теперь выберите Space:`, spaces.map((sp) => [
          { text: trimButton(sp.name), callback_data: `sp:${workspaceId}:${sp.id}` },
        ]));
      }

      if (type === 'sp') {
        const [workspaceId, spaceId] = parts;
        const [folders, spaceLists] = await Promise.all([getFolders(spaceId), getSpaceLists(spaceId)]);
        const keyboard = [
          [{ text: '✅ Подписаться на весь Space', callback_data: `subsp:${workspaceId}:${spaceId}` }],
          ...folders.map((f) => [{ text: `📁 ${trimButton(f.name, 45)}`, callback_data: `fold:${workspaceId}:${spaceId}:${f.id}` }]),
          ...spaceLists.map((l) => [{ text: `📋 ${trimButton(l.name, 45)}`, callback_data: `list:${workspaceId}:${spaceId}:0:${l.id}` }]),
        ];
        await bot.editMessageText('Выберите Folder/List или весь Space:', {
          chat_id: chatId,
          message_id: messageId,
          reply_markup: { inline_keyboard: keyboard },
        });
        return bot.answerCallbackQuery(query.id);
      }

      if (type === 'fold') {
        const [workspaceId, spaceId, folderId] = parts;
        const lists = await getFolderLists(folderId);
        const keyboard = [
          [{ text: '✅ Подписаться на весь Folder', callback_data: `subfold:${workspaceId}:${spaceId}:${folderId}` }],
          ...lists.map((l) => [{ text: `📋 ${trimButton(l.name, 45)}`, callback_data: `list:${workspaceId}:${spaceId}:${folderId}:${l.id}` }]),
        ];
        await bot.editMessageText('Выберите List или весь Folder:', {
          chat_id: chatId,
          message_id: messageId,
          reply_markup: { inline_keyboard: keyboard },
        });
        return bot.answerCallbackQuery(query.id);
      }

      if (type === 'subsp') {
        const [workspaceId, spaceId] = parts;
        await saveSubscription(chatId, { workspaceId, spaceId, label: `Space ${spaceId}` });
        return subscribed(query, 'Space');
      }

      if (type === 'subfold') {
        const [workspaceId, spaceId, folderId] = parts;
        await saveSubscription(chatId, { workspaceId, spaceId, folderId, label: `Folder ${folderId}` });
        return subscribed(query, 'Folder');
      }

      if (type === 'list') {
        const [workspaceId, spaceId, folderIdRaw, listId] = parts;
        const folderId = folderIdRaw === '0' ? null : folderIdRaw;
        await saveSubscription(chatId, { workspaceId, spaceId, folderId, listId, label: `List ${listId}` });
        return subscribed(query, 'List');
      }
    } catch (err) {
      await bot.answerCallbackQuery(query.id, { text: `Ошибка: ${err.message}`, show_alert: true });
    }
  });

  async function edit(query, text, inlineKeyboard) {
    await bot.editMessageText(text, {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
      reply_markup: { inline_keyboard: inlineKeyboard },
    });
    await bot.answerCallbackQuery(query.id);
  }

  async function subscribed(query, sourceName) {
    await bot.editMessageText(
      `✅ ${sourceName} подключён.\n\nУведомления уже включены. Команда /unwatch отключит их.`,
      { chat_id: query.message.chat.id, message_id: query.message.message_id }
    );
    await bot.answerCallbackQuery(query.id);
  }

  console.log('🤖 Telegram bot started (polling)');
  return bot;
}

async function saveSubscription(chatId, { workspaceId, spaceId = null, folderId = null, listId = null, label }) {
  let existing = await pool.query(
    `SELECT id FROM clickup_connections
     WHERE workspace_id = $1
       AND COALESCE(space_id, '') = COALESCE($2, '')
       AND COALESCE(folder_id, '') = COALESCE($3, '')
       AND COALESCE(list_id, '') = COALESCE($4, '')
     LIMIT 1`,
    [workspaceId, spaceId, folderId, listId]
  );

  let connectionId = existing.rows[0]?.id;
  if (!connectionId) {
    const inserted = await pool.query(
      `INSERT INTO clickup_connections (workspace_id, space_id, folder_id, list_id, label)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [workspaceId, spaceId, folderId, listId, label]
    );
    connectionId = inserted.rows[0].id;
  }

  await pool.query(
    `INSERT INTO subscriptions (chat_id, connection_id, is_active)
     VALUES ($1, $2, true)
     ON CONFLICT (chat_id, connection_id) DO UPDATE SET is_active = true`,
    [chatId, connectionId]
  );
}

async function getSubscribedListIds(chatId) {
  const { rows } = await pool.query(
    `SELECT c.space_id, c.folder_id, c.list_id
     FROM subscriptions s
     JOIN clickup_connections c ON s.connection_id = c.id
     WHERE s.chat_id = $1 AND s.is_active = true`,
    [chatId]
  );

  const listIds = new Set();
  for (const row of rows) {
    if (row.list_id) {
      listIds.add(row.list_id);
      continue;
    }

    if (row.folder_id) {
      const lists = await getFolderLists(row.folder_id);
      lists.forEach((l) => listIds.add(l.id));
      continue;
    }

    if (row.space_id) {
      const [folders, directLists] = await Promise.all([getFolders(row.space_id), getSpaceLists(row.space_id)]);
      directLists.forEach((l) => listIds.add(l.id));
      for (const folder of folders) {
        const lists = await getFolderLists(folder.id);
        lists.forEach((l) => listIds.add(l.id));
      }
    }
  }

  return [...listIds];
}

async function ensureChat(chat) {
  await pool.query(
    `INSERT INTO telegram_chats (id, title, type)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, type = EXCLUDED.type`,
    [chat.id, chat.title || chat.username || String(chat.id), chat.type]
  );
}

function trimButton(text, max = 50) {
  const value = String(text || 'Без названия');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function escapeMarkdown(text) {
  return String(text).replace(/[_*[\]()]/g, '\\$&');
}

module.exports = { createBot };
