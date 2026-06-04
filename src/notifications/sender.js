const pool = require('../db/pool');
const { getBotInstance } = require('../bot/instance');

const EVENT_LABELS = {
  taskCreated: '🆕 Новая задача',
  taskUpdated: '✏️ Задача обновлена',
  taskStatusUpdated: '🔄 Статус изменён',
  taskPriorityUpdated: '⚡ Приоритет изменён',
  taskAssigneeUpdated: '👤 Исполнитель изменён',
  taskDueDateUpdated: '📅 Дедлайн изменён',
  taskDeleted: '🗑 Задача удалена',
};

const PRIORITY_EMOJI = {
  urgent: '🔴',
  high: '🟠',
  normal: '🟡',
  low: '🔵',
};

/**
 * Format a ClickUp task into a readable Telegram message
 */
function formatMessage(task, eventType) {
  const eventLabel = EVENT_LABELS[eventType] || '📌 Событие';
  const priority = task.priority?.priority || 'normal';
  const priorityEmoji = PRIORITY_EMOJI[priority] || '⚪';
  const priorityLabel = priority.charAt(0).toUpperCase() + priority.slice(1);

  const assignees = (task.assignees || []).map((a) => a.username).join(', ') || '—';
  const status = task.status?.status || '—';
  const dueDate = task.due_date
    ? new Date(parseInt(task.due_date)).toLocaleDateString('ru-RU')
    : '—';

  return (
    `${eventLabel}\n\n` +
    `📋 *${escapeMarkdown(task.name)}*\n` +
    `${priorityEmoji} Приоритет: ${priorityLabel}\n` +
    `🔘 Статус: ${escapeMarkdown(status)}\n` +
    `👤 Исполнитель: ${escapeMarkdown(assignees)}\n` +
    `📅 Дедлайн: ${dueDate}\n` +
    `🔗 [Открыть задачу](${task.url})`
  );
}

function escapeMarkdown(text) {
  return String(text).replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&');
}

/**
 * Find all active subscriptions that match this task's list/folder/space
 * and send notifications to each chat.
 */
async function sendTaskNotification(task, eventType) {
  const bot = getBotInstance();
  if (!bot) return;

  const listId = task.list?.id;
  const folderId = task.folder?.id;
  const spaceId = task.space?.id;

  // Find matching subscriptions (list > folder > space match)
  const { rows: subs } = await pool.query(
    `SELECT DISTINCT s.chat_id
     FROM subscriptions s
     JOIN clickup_connections c ON s.connection_id = c.id
     WHERE s.is_active = true
       AND (
         (c.list_id = $1 AND $1 IS NOT NULL)
         OR (c.folder_id = $2 AND $2 IS NOT NULL)
         OR (c.space_id = $3 AND $3 IS NOT NULL)
       )`,
    [listId || null, folderId || null, spaceId || null]
  );

  if (subs.length === 0) return;

  const message = formatMessage(task, eventType);
  const inlineKeyboard = {
    inline_keyboard: [[{ text: '📂 Открыть в ClickUp', url: task.url }]],
  };

  for (const { chat_id } of subs) {
    try {
      await bot.sendMessage(chat_id, message, {
        parse_mode: 'MarkdownV2',
        reply_markup: inlineKeyboard,
        disable_web_page_preview: true,
      });
    } catch (err) {
      console.error(`Failed to send to chat ${chat_id}:`, err.message);
    }
  }
}

module.exports = { sendTaskNotification, formatMessage };
