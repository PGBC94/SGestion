import { create } from 'zustand'
import { connectSocket, disconnectSocket } from '../lib/socket.js'

const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,

  setAuth: (user, accessToken, refreshToken) => {
    localStorage.setItem('accessToken', accessToken)
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken)
    set({ user, accessToken, isAuthenticated: true })
    connectSocket(accessToken)
  },

  logout: () => {
    disconnectSocket()
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    set({ user: null, accessToken: null, isAuthenticated: false })
  },

  loadFromStorage: () => {
    const token = localStorage.getItem('accessToken')
    if (token) {
      set({ accessToken: token, isAuthenticated: true })
    }
  },

  setUser: (user) => set({ user }),
}))

export default useAuthStore
