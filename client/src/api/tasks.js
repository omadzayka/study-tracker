import { request } from './request.js';

// filters: { status, course, page, limit }; empty values are left out.
export const listTasks = (filters = {}) => request('/tasks', { query: filters });

export const getTask = (id) => request(`/tasks/${encodeURIComponent(id)}`);

export const createTask = (task) => request('/tasks', { method: 'POST', body: task });

export const updateTask = (id, changes) =>
  request(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });

export const deleteTask = (id) => request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
