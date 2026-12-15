import { request } from './request.js';

function taskPath(id) {
  return `/api/tasks/${encodeURIComponent(id)}`;
}

// Only the filters that are set end up in the query string, for example ?status=todo&page=2.
export function listTasks({ status, course, page, limit } = {}, signal) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries({ status, course, page, limit })) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(name, String(value));
    }
  }
  const query = params.toString();
  return request(query ? `/api/tasks?${query}` : '/api/tasks', { signal });
}

export function getTask(id, signal) {
  return request(taskPath(id), { signal });
}

export function createTask(task) {
  return request('/api/tasks', { method: 'POST', body: task });
}

export function updateTask(id, changes) {
  return request(taskPath(id), { method: 'PATCH', body: changes });
}

export function deleteTask(id) {
  return request(taskPath(id), { method: 'DELETE' });
}