import { createServer } from 'http'
import { Server as SocketIO } from 'socket.io'
import jwt from 'jsonwebtoken'
import app from './app.js'
import { env } from './config/env.js'
import { setIO } from './lib/socket.js'
import { prisma } from './lib/prisma.js'
import { getProjectMember, requireSameCompany } from './lib/permissions.js'

const httpServer = createServer(app)

// ─── Socket.io ────────────────────────────────────────────────────────────────
const io = new SocketIO(httpServer, {
  cors: {
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST'],
  },
})

io.use((socket, next) => {
  const token = socket.handshake.auth?.token
  if (!token) return next(new Error('No token'))
  try {
    const payload = jwt.verify(token, env.JWT_SECRET)
    socket.userId = payload.sub
    next()
  } catch {
    next(new Error('Token inválido'))
  }
})

setIO(io)

io.on('connection', (socket) => {
  console.log(`🔌 Socket conectado: ${socket.id} — usuario: ${socket.userId}`)

  socket.on('join:project', async (projectId) => {
    try {
      const project = await prisma.project.findUnique({ where: { id: projectId } })
      if (!project) return
      await requireSameCompany(project, socket.userId)
      const member = await getProjectMember(projectId, socket.userId)
      if (!member) return
      socket.join(`project:${projectId}`)
    } catch {
      // silently reject unauthorized joins
    }
  })

  socket.on('leave:project', (projectId) => {
    socket.leave(`project:${projectId}`)
  })

  socket.on('disconnect', () => {
    console.log(`🔌 Socket desconectado: ${socket.id}`)
  })
})

// ─── Start ────────────────────────────────────────────────────────────────────
httpServer.listen(env.PORT, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${env.PORT}`)
  console.log(`   Entorno: ${env.NODE_ENV}`)
  console.log(`   Cliente permitido: ${env.CLIENT_URL}`)
})

export { io }
