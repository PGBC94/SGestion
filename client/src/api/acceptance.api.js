import api from './axios.js'

export const getAcceptanceCriteria = (taskId) =>
  api.get(`/tasks/${taskId}/acceptance`).then((r) => r.data)

export const createItem = (taskId, data) =>
  api.post(`/tasks/${taskId}/acceptance`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/acceptance/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/acceptance/${itemId}`)

export const submitForReview = (taskId) =>
  api.post(`/tasks/${taskId}/review/submit`).then((r) => r.data)

export const approveReview = (taskId) =>
  api.post(`/tasks/${taskId}/review/approve`).then((r) => r.data)

export const rejectReview = (taskId, data) =>
  api.post(`/tasks/${taskId}/review/reject`, data).then((r) => r.data)
