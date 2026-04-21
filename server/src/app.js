import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { env } from './config/env.js'
import { getIO } from './lib/socket.js'
import authRoutes from './modules/auth/auth.routes.js'
import projectsRoutes from './modules/projects/projects.routes.js'
import tasksRoutes from './modules/tasks/tasks.routes.js'
import checklistsRoutes from './modules/checklists/checklists.routes.js'
import bugsRoutes from './modules/bugs/bugs.routes.js'
import timeLogsRoutes from './modules/time-logs/time-logs.routes.js'
import labelsRoutes from './modules/labels/labels.routes.js'
import companiesRoutes from './modules/companies/companies.routes.js'
import teamsRoutes from './modules/teams/teams.routes.js'
import sprintsRoutes from './modules/sprints/sprints.routes.js'
import backlogRoutes from './modules/backlog/backlog.routes.js'
import acceptanceRoutes from './modules/acceptance/acceptance.routes.js'
import dodRoutes from './modules/dod/dod.routes.js'
import costRoutes from './modules/cost/cost.routes.js'
import analyticsRoutes from './modules/analytics/analytics.routes.js'

const app = express()

// ─── Seguridad: HTTP headers ──────────────────────────────────────────────────
app.use(helmet())

// ─── CORS: solo permite el origen del cliente ─────────────────────────────────
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

// ─── Rate limiting: auth endpoints (stricter) ────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de autenticación. Intenta en 15 minutos.' },
})
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/auth/refresh', authLimiter)

// ─── Rate limiting global ─────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes, intenta más tarde.' },
})
app.use(limiter)

// ─── Body parser con límite de payload ───────────────────────────────────────
app.use(express.json({ limit: '10kb' }))
app.use(express.urlencoded({ extended: true, limit: '10kb' }))

// ─── Healthcheck ──────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({ status: 'ok', env: env.NODE_ENV })
})

// ─── Auth routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes)

// ─── Projects routes ──────────────────────────────────────────────────────────
app.use('/api/projects', projectsRoutes)

// ─── Companies & Teams routes ─────────────────────────────────────────────────
app.use('/api/companies', companiesRoutes)
app.use('/api/teams', teamsRoutes)

// ─── Phase 2 routes ───────────────────────────────────────────────────────────
app.use('/api', sprintsRoutes)
app.use('/api', backlogRoutes)
app.use('/api', tasksRoutes)
app.use('/api', checklistsRoutes)
app.use('/api', bugsRoutes)
app.use('/api', timeLogsRoutes)
app.use('/api', labelsRoutes)

// ─── Phase 3 routes (Quality Gates) ──────────────────────────────────────────
app.use('/api', acceptanceRoutes)
app.use('/api', dodRoutes)

// ─── Phase 4 routes (Estimation & Cost) ──────────────────────────────────────
app.use('/api', costRoutes)

// ─── Phase 5 routes (Analytics) ──────────────────────────────────────────────
app.use('/api', analyticsRoutes)

// ─── Socket test (temp) ───────────────────────────────────────────────────────
app.get('/api/socket-test', (_req, res) => {
  res.json({ socketReady: !!getIO() })
})

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' })
})

// ─── Error handler global ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500
  const message =
    env.NODE_ENV === 'production' && status === 500
      ? 'Error interno del servidor.'
      : err.message
  const body = { error: message }
  if (err.details) body.details = err.details
  res.status(status).json(body)
})

export default app
