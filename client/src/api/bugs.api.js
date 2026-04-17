import api from './axios.js'

export const getBug = (taskId) => api.get(`/tasks/${taskId}/bug`).then((r) => r.data)

export const createBug = (taskId, data) =>
  api.post(`/tasks/${taskId}/bug`, data).then((r) => r.data)

export const updateBug = (id, data) => api.patch(`/bugs/${id}`, data).then((r) => r.data)

export const deleteBug = (id) => api.delete(`/bugs/${id}`)
