import api from './axios.js'

export const getCompanies = () => api.get('/companies').then((r) => r.data)

export const getCompany = (id) => api.get(`/companies/${id}`).then((r) => r.data)

export const createCompany = (data) => api.post('/companies', data).then((r) => r.data)

export const updateCompany = (id, data) =>
  api.patch(`/companies/${id}`, data).then((r) => r.data)

export const deleteCompany = (id) => api.delete(`/companies/${id}`)

export const inviteMember = (id, data) =>
  api.post(`/companies/${id}/members`, data).then((r) => r.data)

export const removeMember = (id, userId) =>
  api.delete(`/companies/${id}/members/${userId}`)

export const listMembers = (id) =>
  api.get(`/companies/${id}/members`).then((r) => r.data)

export const listProjects = (id) =>
  api.get(`/companies/${id}/projects`).then((r) => r.data)
