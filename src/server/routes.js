const express = require('express');
const { processWebhookEvent } = require('../clickup/webhook');

const router = express.Router();

router.post('/clickup', express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.headers['x-signature'];
  const rawBody = req.body;

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  try {
    const result = await processWebhookEvent(rawBody, signature, payload);
    if (result.reason === 'invalid_signature') return res.status(401).json(result);
    return res.status(200).json(result);
  } catch (err) {
    console.error('Webhook processing error:', err.message);
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
