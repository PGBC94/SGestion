import api from './axios.js'

export const getLabels = (projectId) =>
  api.get(`/projects/${projectId}/labels`).then((r) => r.data)

export const createLabel = (projectId, data) =>
  api.post(`/projects/${projectId}/labels`, data).then((r) => r.data)

export const updateLabel = (id, data) => api.patch(`/labels/${id}`, data).then((r) => r.data)

export const deleteLabel = (id) => api.delete(`/labels/${id}`)
