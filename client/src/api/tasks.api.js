import api from './axios.js'

export const getTasks = (projectId, params = {}) =>
  api.get(`/projects/${projectId}/tasks`, { params }).then((r) => r.data)

export const createTask = (projectId, data) =>
  api.post(`/projects/${projectId}/tasks`, data).then((r) => r.data)

export const getTask = (id) => api.get(`/tasks/${id}`).then((r) => r.data)

export const updateTask = (id, data) => api.patch(`/tasks/${id}`, data).then((r) => r.data)

export const deleteTask = (id) => api.delete(`/tasks/${id}`)

export const updateTaskStatus = (id, status) =>
  api.patch(`/tasks/${id}/status`, { status }).then((r) => r.data)

export const reorderTasks = (updates) =>
  api.patch('/tasks/reorder', updates).then((r) => r.data)

export const addLabel = (id, labelId) =>
  api.post(`/tasks/${id}/labels`, { labelId }).then((r) => r.data)

export const removeLabel = (id, labelId) => api.delete(`/tasks/${id}/labels/${labelId}`)
