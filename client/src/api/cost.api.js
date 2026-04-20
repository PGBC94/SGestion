import api from './axios.js'

export const getCostBreakdown = (projectId, sprintId = null) => {
  const params = sprintId ? { sprintId } : {}
  return api.get(`/projects/${projectId}/cost`, { params }).then((r) => r.data)
}

export const updateMemberRate = (companyId, userId, data) =>
  api.patch(`/companies/${companyId}/members/${userId}/rate`, data).then((r) => r.data)
