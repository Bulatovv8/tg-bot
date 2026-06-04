require('dotenv').config();
const { createWebhook } = require('../src/clickup/api');

async function main() {
  const workspaceId = process.env.CLICKUP_WORKSPACE_ID || process.argv[2];
  const baseUrl = process.env.WEBHOOK_BASE_URL || process.argv[3];

  if (!process.env.CLICKUP_API_TOKEN) throw new Error('CLICKUP_API_TOKEN is missing');
  if (!workspaceId) throw new Error('CLICKUP_WORKSPACE_ID is missing');
  if (!baseUrl) throw new Error('WEBHOOK_BASE_URL is missing');

  const endpoint = `${baseUrl.replace(/\/$/, '')}/webhook/clickup`;
  const result = await createWebhook(workspaceId, endpoint, process.env.CLICKUP_WEBHOOK_SECRET);

  console.log('✅ ClickUp webhook created');
  console.log(JSON.stringify({ endpoint, result }, null, 2));
}

main().catch((err) => {
  console.error('❌ Failed to create webhook:', err.response?.data || err.message);
  process.exit(1);
});
