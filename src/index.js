require('dotenv').config();
const express = require('express');
const pool = require('./db/pool');
const routes = require('./server/routes');
const { createBot } = require('./bot/commands');

const app = express();
const PORT = process.env.PORT || 3000;

// Mount webhook routes (raw body parsing handled inside)
app.use('/webhook', routes);

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🔗 Webhook endpoint: POST /webhook/clickup`);
  console.log(`❤️  Health check:    GET  /webhook/health`);

  // Verify DB connection
  try {
    await pool.query('SELECT 1');
    console.log('🗄  Database connected');
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
    process.exit(1);
  }

  // Start Telegram bot
  createBot();
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down…');
  await pool.end();
  process.exit(0);
});
