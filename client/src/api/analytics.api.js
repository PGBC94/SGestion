import api from './axios.js'

export const getSprintAnalytics = (projectId, sprintId = null) => {
  const params = sprintId ? { sprintId } : {}
  return api.get(`/projects/${projectId}/analytics`, { params }).then((r) => r.data)
}

export const getCumulativeAnalytics = (projectId, userId) =>
  api.get(`/projects/${projectId}/analytics/cumulative`, { params: { userId } }).then((r) => r.data)
