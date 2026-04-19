import api from './axios.js'

export const getTemplate = (projectId) =>
  api.get(`/projects/${projectId}/dod`).then((r) => r.data)

export const createItem = (projectId, data) =>
  api.post(`/projects/${projectId}/dod/items`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/dod/items/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/dod/items/${itemId}`)

export const reorderItems = (projectId, updates) =>
  api.patch(`/projects/${projectId}/dod/reorder`, updates).then((r) => r.data)

export const getDodForTask = (taskId) =>
  api.get(`/tasks/${taskId}/dod`).then((r) => r.data)

export const toggleCompletion = (taskId, dodItemId, data) =>
  api.patch(`/tasks/${taskId}/dod/${dodItemId}`, data).then((r) => r.data)
