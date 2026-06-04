const crypto = require('crypto');
const pool = require('../db/pool');
const { getTask } = require('./api');
const { isImportant } = require('../filters/importance');
const { sendTaskNotification } = require('../notifications/sender');

function verifySignature(rawBody, signature) {
  if (!process.env.CLICKUP_WEBHOOK_SECRET) return true;
  if (!signature) return false;

  const expected = crypto
    .createHmac('sha256', process.env.CLICKUP_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const a = Buffer.from(String(expected));
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function buildEventHash(event) {
  const key = `${event.event}:${event.task_id}:${JSON.stringify(event.history_items || [])}`;
  return crypto.createHash('sha256').update(key).digest('hex');
}

async function isDuplicate(taskId, eventHash) {
  const { rows } = await pool.query('SELECT event_hash FROM task_state_cache WHERE task_id = $1', [taskId]);
  if (rows.length && rows[0].event_hash === eventHash) return true;

  await pool.query(
    `INSERT INTO task_state_cache (task_id, event_hash, last_notified_at)
     VALUES ($1, $2, now())
     ON CONFLICT (task_id) DO UPDATE SET event_hash = $2, last_notified_at = now()`,
    [taskId, eventHash]
  );
  return false;
}

async function markLastLogError(taskId, error) {
  await pool.query(
    `UPDATE event_logs
     SET error = $1
     WHERE id = (
       SELECT id FROM event_logs
       WHERE task_id = $2 AND processed = false
       ORDER BY created_at DESC
       LIMIT 1
     )`,
    [error, taskId]
  );
}

async function processWebhookEvent(rawBody, signature, payload) {
  if (!verifySignature(rawBody, signature)) {
    console.warn('⚠️ Invalid webhook signature');
    return { ok: false, reason: 'invalid_signature' };
  }

  const { event, task_id: taskId } = payload;
  await pool.query('INSERT INTO event_logs (event_type, task_id, payload) VALUES ($1, $2, $3)', [event, taskId, payload]);

  if (!taskId) return { ok: true, reason: 'no_task_id' };

  const eventHash = buildEventHash(payload);
  if (await isDuplicate(taskId, eventHash)) return { ok: true, reason: 'duplicate' };

  let task;
  try {
    task = await getTask(taskId);
  } catch (err) {
    await markLastLogError(taskId, err.message);
    return { ok: false, reason: 'clickup_api_error' };
  }

  if (!(await isImportant(task))) return { ok: true, reason: 'not_important' };

  await sendTaskNotification(task, event);
  await pool.query('UPDATE event_logs SET processed = true WHERE task_id = $1 AND processed = false', [taskId]);

  return { ok: true, reason: 'notified' };
}

module.exports = { processWebhookEvent, verifySignature };
