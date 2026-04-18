import api from './axios.js'

export const getSprints = (projectId) =>
  api.get(`/projects/${projectId}/sprints`).then((r) => r.data)

export const createSprint = (projectId, data) =>
  api.post(`/projects/${projectId}/sprints`, data).then((r) => r.data)

export const getSprint = (id) =>
  api.get(`/sprints/${id}`).then((r) => r.data)

export const updateSprint = (id, data) =>
  api.patch(`/sprints/${id}`, data).then((r) => r.data)

export const startSprint = (id) =>
  api.post(`/sprints/${id}/start`).then((r) => r.data)

export const completeSprint = (id) =>
  api.post(`/sprints/${id}/complete`).then((r) => r.data)

export const deleteSprint = (id) =>
  api.delete(`/sprints/${id}`).then((r) => r.data)

export const updateScrumRole = (projectId, memberId, scrumRole) =>
  api.patch(`/projects/${projectId}/members/${memberId}/scrum-role`, { scrumRole }).then((r) => r.data)
