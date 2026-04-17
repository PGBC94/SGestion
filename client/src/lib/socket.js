import { io } from 'socket.io-client'

const SOCKET_URL =
  import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000'

let socket = null

export function getSocket() {
  return socket
}

export function connectSocket(accessToken) {
  if (socket?.connected) return socket

  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    autoConnect: true,
  })

  socket.on('connect_error', (err) => {
    console.error('Socket connect error:', err.message)
  })

  return socket
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
