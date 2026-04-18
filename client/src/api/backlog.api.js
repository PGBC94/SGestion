import api from './axios.js'

export const getBacklog = (projectId) =>
  api.get(`/projects/${projectId}/backlog`).then((r) => r.data)

export const reorderBacklog = (projectId, updates) =>
  api.patch(`/projects/${projectId}/backlog/reorder`, updates).then((r) => r.data)

export const moveToSprint = (projectId, taskId, sprintId) =>
  api.patch(`/projects/${projectId}/backlog/${taskId}/move-to-sprint`, { sprintId }).then((r) => r.data)
