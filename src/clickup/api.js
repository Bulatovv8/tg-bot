const axios = require('axios');

const client = axios.create({
  baseURL: 'https://api.clickup.com/api/v2',
  headers: {
    Authorization: process.env.CLICKUP_API_TOKEN,
    'Content-Type': 'application/json',
  },
});

async function getTask(taskId) {
  const { data } = await client.get(`/task/${taskId}`);
  return data;
}

async function getTasksFromList(listId) {
  const { data } = await client.get(`/list/${listId}/task`, {
    params: {
      include_closed: false,
      order_by: 'updated',
      reverse: true,
      subtasks: true,
    },
  });
  return data.tasks || [];
}

async function getWorkspaces() {
  const { data } = await client.get('/team');
  return data.teams || [];
}

async function getSpaces(workspaceId) {
  const { data } = await client.get(`/team/${workspaceId}/space`, {
    params: { archived: false },
  });
  return data.spaces || [];
}

async function getFolders(spaceId) {
  const { data } = await client.get(`/space/${spaceId}/folder`, {
    params: { archived: false },
  });
  return data.folders || [];
}

async function getFolderLists(folderId) {
  const { data } = await client.get(`/folder/${folderId}/list`, {
    params: { archived: false },
  });
  return data.lists || [];
}

async function getSpaceLists(spaceId) {
  const { data } = await client.get(`/space/${spaceId}/list`, {
    params: { archived: false },
  });
  return data.lists || [];
}

async function createWebhook(workspaceId, endpoint, secret, options = {}) {
  const payload = {
    endpoint,
    events: [
      'taskCreated',
      'taskUpdated',
      'taskDeleted',
      'taskStatusUpdated',
      'taskPriorityUpdated',
      'taskAssigneeUpdated',
      'taskDueDateUpdated',
    ],
  };

  if (secret) payload.secret = secret;
  if (options.spaceId) payload.space_id = options.spaceId;
  if (options.folderId) payload.folder_id = options.folderId;
  if (options.listId) payload.list_id = options.listId;

  const { data } = await client.post(`/team/${workspaceId}/webhook`, payload);
  return data;
}

module.exports = {
  getTask,
  getTasksFromList,
  getWorkspaces,
  getSpaces,
  getFolders,
  getFolderLists,
  getSpaceLists,
  getTasksFromList,
  createWebhook,
};
