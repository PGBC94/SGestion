# External Integrations

**Analysis Date:** 2026-04-17

## APIs & External Services

**None detected beyond the self-hosted REST API and WebSocket server.** There are no third-party SaaS APIs (payment processors, email providers, SMS, maps, etc.) integrated.

## Data Storage

**Databases:**
- PostgreSQL (self-managed or Railway-managed)
  - Connection: `DATABASE_URL` env var (format: `postgresql://USER:PASSWORD@HOST:5432/sgestion`)
  - ORM/Client: Prisma 6 (`server/src/lib/prisma.js`)
  - Schema: `server/prisma/schema.prisma`
  - Migrations: `server/prisma/migrations/` (4 migrations as of analysis date)
  - Client singleton pattern with `globalThis` guard for dev hot-reload safety

**File Storage:**
- Local filesystem only — no S3, GCS, or CDN integration detected. Avatar field on `User` model is a `String?` (presumably a URL, not binary upload).

**Caching:**
- None — no Redis, Memcached, or in-memory cache layer detected.

## Authentication & Identity

**Auth Provider:** Custom — no third-party identity provider (Auth0, Clerk, Supabase Auth, etc.)

**Implementation:**
- Strategy: JWT-based dual-token (access + refresh)
- Access token: short-lived (default `15m`), signed with `JWT_SECRET`
- Refresh token: long-lived (default `7d`), signed with `JWT_REFRESH_SECRET`, stored in `RefreshToken` DB table
- Password hashing: bcrypt with 12 salt rounds (`server/src/modules/auth/auth.service.js`)
- Token storage (client): `localStorage` (`accessToken`, `refreshToken` keys) — see `client/src/api/axios.js`
- HTTP transport: `Authorization: Bearer <token>` header on every request
- Auto-refresh: Axios response interceptor retries once on 401, queuing concurrent requests during refresh (`client/src/api/axios.js`)
- Socket auth: JWT passed in `socket.handshake.auth.token`, verified server-side at connection (`server/src/index.js`)
- Server middleware: `server/src/middlewares/auth.middleware.js`

**Roles:**
- Global roles: `ADMIN`, `MANAGER`, `DEVELOPER`, `QA` (Prisma `Role` enum)
- Per-project roles: `OWNER`, `ADMIN`, `MEMBER`, `VIEWER` (Prisma `ProjectRole` enum)

## Real-time Communication

**WebSocket:**
- Socket.IO 4.8.1 on the server, socket.io-client 4.8.3 on the client
- Server: `server/src/index.js` — Socket.IO attached to the same HTTP server as Express
- Client: `client/src/lib/socket.js` — singleton socket, connected/disconnected per auth session
- CORS: restricted to `CLIENT_URL` env var
- Rooms: project-scoped (`project:<projectId>`) — clients join/leave via `join:project` / `leave:project` events
- IO instance shared across server modules via `server/src/lib/socket.js` (`setIO` / `getIO`)

## Monitoring & Observability

**Error Tracking:**
- None — no Sentry, Datadog, or similar integration detected.

**Logs:**
- `console.log` / `console.error` only. No structured logging library (Winston, Pino, etc.).
- Key log events: server start, socket connect/disconnect, env validation failures.

**Health Check:**
- `GET /` returns `{ status: 'ok', env: NODE_ENV }` (`server/src/app.js`)
- `GET /api/socket-test` returns `{ socketReady: boolean }` (`server/src/app.js`)

## CI/CD & Deployment

**Hosting:**
- Railway — both workspaces configured with `railway.json` using the Railpack builder
- Client: `client/railway.json` — build only (serves static output)
- Server: `server/railway.json` — runs `npx prisma migrate deploy && node src/index.js` on deploy

**CI Pipeline:**
- None detected — no GitHub Actions, CircleCI, or similar workflows found.

## Environment Configuration

**Required server env vars:**
- `DATABASE_URL` — PostgreSQL connection string (validated as URL by Zod)
- `JWT_SECRET` — minimum 32 characters
- `JWT_REFRESH_SECRET` — minimum 32 characters, must differ from `JWT_SECRET`
- `CLIENT_URL` — full URL of the frontend (validated as URL by Zod), used for CORS and Socket.IO origin

**Optional server env vars (with defaults):**
- `JWT_EXPIRES_IN` — default `15m`
- `JWT_REFRESH_EXPIRES_IN` — default `7d`
- `PORT` — default `4000`
- `NODE_ENV` — default `development`; accepts `development`, `production`, `test`
- `RATE_LIMIT_WINDOW_MS` — default `900000` (15 minutes)
- `RATE_LIMIT_MAX` — default `100` requests per window

**Required client env vars:**
- `VITE_API_URL` — base URL for the API including `/api` path suffix (e.g., `https://sgestion-server.up.railway.app/api`)

**Secrets location:**
- `server/.env` (local development, gitignored)
- `client/.env` (local development, gitignored)
- Root `.env.example` mirrors server env vars (convenience copy)
- Production secrets managed via Railway service environment variables

## Webhooks & Callbacks

**Incoming:** None detected.

**Outgoing:** None detected.

---

*Integration audit: 2026-04-17*
