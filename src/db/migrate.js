require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS telegram_chats (
        id BIGINT PRIMARY KEY,
        title TEXT,
        type TEXT,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS clickup_connections (
        id SERIAL PRIMARY KEY,
        workspace_id TEXT,
        space_id TEXT,
        folder_id TEXT,
        list_id TEXT,
        label TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS subscriptions (
        id SERIAL PRIMARY KEY,
        chat_id BIGINT REFERENCES telegram_chats(id) ON DELETE CASCADE,
        connection_id INT REFERENCES clickup_connections(id) ON DELETE CASCADE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now(),
        UNIQUE(chat_id, connection_id)
      );

      CREATE TABLE IF NOT EXISTS important_rules (
        id SERIAL PRIMARY KEY,
        rule_type TEXT NOT NULL,
        rule_value TEXT NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS task_state_cache (
        task_id TEXT PRIMARY KEY,
        event_hash TEXT NOT NULL,
        last_notified_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS event_logs (
        id SERIAL PRIMARY KEY,
        event_type TEXT,
        task_id TEXT,
        payload JSONB,
        processed BOOLEAN DEFAULT false,
        error TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      -- Default importance rules
      INSERT INTO important_rules (rule_type, rule_value, description)
      VALUES
        ('priority', 'high', 'Tasks with High priority'),
        ('priority', 'urgent', 'Tasks with Urgent priority'),
        ('tag', 'important', 'Tasks tagged important'),
        ('tag', 'notify', 'Tasks tagged notify'),
        ('tag', 'tg', 'Tasks tagged tg'),
        ('custom_field', 'telegram_notify', 'Tasks with telegram_notify = true')
      ON CONFLICT DO NOTHING;
    `);
    console.log('✅ Migration completed successfully');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
