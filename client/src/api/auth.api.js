import api from './axios.js'

export const login = (credentials) => api.post('/auth/login', credentials).then((r) => r.data)

export const register = (data) => api.post('/auth/register', data).then((r) => r.data)

export const logout = (refreshToken) => api.post('/auth/logout', { refreshToken }).then((r) => r.data)

export const getMe = () => api.get('/auth/me').then((r) => r.data)

export const refresh = (refreshToken) =>
  api.post('/auth/refresh', { refreshToken }).then((r) => r.data)
