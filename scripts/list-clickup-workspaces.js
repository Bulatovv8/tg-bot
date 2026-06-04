require('dotenv').config();
const { getWorkspaces } = require('../src/clickup/api');

async function main() {
  const workspaces = await getWorkspaces();
  if (!workspaces.length) {
    console.log('No ClickUp workspaces found');
    return;
  }

  console.log('ClickUp workspaces:');
  for (const ws of workspaces) {
    console.log(`- ${ws.name}: ${ws.id}`);
  }
}

main().catch((err) => {
  console.error('❌ Failed:', err.response?.data || err.message);
  process.exit(1);
});
