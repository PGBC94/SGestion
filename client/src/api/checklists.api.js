import api from './axios.js'

export const getChecklist = (taskId) =>
  api.get(`/tasks/${taskId}/checklist`).then((r) => r.data)

export const createItem = (taskId, data) =>
  api.post(`/tasks/${taskId}/checklist`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/checklist/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/checklist/${itemId}`)

export const reorderItems = (taskId, updates) =>
  api.patch(`/tasks/${taskId}/checklist/reorder`, updates).then((r) => r.data)
