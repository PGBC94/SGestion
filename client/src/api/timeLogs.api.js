import api from './axios.js'

export const getTimeLogs = (taskId) =>
  api.get(`/tasks/${taskId}/time-logs`).then((r) => r.data)

export const getProjectTimeLogs = (projectId, params = {}) =>
  api.get(`/projects/${projectId}/time-logs`, { params }).then((r) => r.data)

export const getTotalTime = (taskId) =>
  api.get(`/tasks/${taskId}/time-logs/total`).then((r) => r.data)

export const startTimer = (taskId) =>
  api.post(`/tasks/${taskId}/time-logs/start`).then((r) => r.data)

export const stopTimer = (id) => api.patch(`/time-logs/${id}/stop`).then((r) => r.data)

export const updateLog = (id, data) => api.patch(`/time-logs/${id}`, data).then((r) => r.data)

export const deleteLog = (id) => api.delete(`/time-logs/${id}`)
