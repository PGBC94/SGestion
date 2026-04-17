# Technology Stack

**Analysis Date:** 2026-04-17

## Languages

**Primary:**
- JavaScript (ESM) - All source code in both `client/` and `server/` workspaces. No TypeScript.

**Secondary:**
- JSX - React component templates in `client/src/`

## Runtime

**Environment:**
- Node.js v22.15.1

**Package Manager:**
- npm 10.9.2
- Lockfile: `package-lock.json` present at monorepo root

## Frameworks

**Backend:**
- Express 4.21.2 - HTTP server and REST API (`server/src/app.js`)

**Frontend:**
- React 19.2.4 - UI component framework (`client/src/`)
- React Router DOM 7.14.1 - Client-side routing (`client/src/App.jsx`)

**Build/Dev (Client):**
- Vite 8.0.4 - Dev server and production bundler (`client/vite.config.js`)
- `@vitejs/plugin-react` 6.0.1 - React Fast Refresh integration

**Styling:**
- Tailwind CSS 3.4.17 - Utility-first CSS (`client/tailwind.config.js`, `client/postcss.config.js`)
- PostCSS 8.4.49 - CSS processing pipeline

**Real-time:**
- Socket.IO 4.8.1 (server) - WebSocket server (`server/src/index.js`)
- socket.io-client 4.8.3 (client) - WebSocket client (`client/src/lib/socket.js`)

**ORM:**
- Prisma 6.0.0 - Database schema, migrations, and query client (`server/prisma/schema.prisma`)
- `@prisma/client` 6.0.0 - Generated query client (`server/src/lib/prisma.js`)

**Testing:**
- Not detected

## Key Dependencies

**Critical (Server):**
- `jsonwebtoken` 9.0.2 - JWT access and refresh token signing (`server/src/modules/auth/auth.service.js`)
- `bcrypt` 6.0.0 - Password hashing with 12 salt rounds (`server/src/modules/auth/auth.service.js`)
- `zod` 3.24.1 - Runtime env validation schema (`server/src/config/env.js`)
- `dotenv` 16.4.7 - Environment variable loading
- `cors` 2.8.5 - Cross-origin request handling (`server/src/app.js`)
- `helmet` 8.0.0 - HTTP security headers (`server/src/app.js`)
- `express-rate-limit` 7.5.0 - Global API rate limiting (`server/src/app.js`)

**Critical (Client):**
- `axios` 1.7.9 - HTTP client with interceptors for token refresh (`client/src/api/axios.js`)
- `zustand` 5.0.12 - Client-side state management (`client/src/stores/`)
- `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2 - Drag-and-drop for Kanban board (`client/src/components/kanban/`)

**Infrastructure:**
- `nodemon` 3.1.9 - Dev server auto-restart (`server/package.json`)
- `concurrently` 8.2.2 - Parallel dev script runner (root `package.json`)

## Configuration

**Environment (Server):**
- Validated at startup with Zod schema in `server/src/config/env.js`
- App will exit with a descriptive error if any required variable is missing or invalid
- Template: `server/.env.example`

**Environment (Client):**
- Vite env vars prefixed with `VITE_`
- Only variable: `VITE_API_URL` (base URL for all API calls)
- Template: `client/.env.example`

**Build:**
- Client: `client/vite.config.js` (minimal, React plugin only)
- CSS: `client/tailwind.config.js`, `client/postcss.config.js`
- ESLint: `client/eslint.config.js` (flat config, ESM, React hooks + Refresh plugins)

## Platform Requirements

**Development:**
- Node.js 22+
- npm 10+
- PostgreSQL (local instance or remote connection via `DATABASE_URL`)
- Run `npm install` at repo root to install all workspace dependencies
- Run `npm run db:migrate` to apply Prisma migrations
- Run `npm run dev` to start both client (port 5173) and server (port 4000) concurrently

**Production:**
- Deployment target: Railway (both `client/railway.json` and `server/railway.json` use Railpack builder)
- Server start command: `npx prisma migrate deploy && node src/index.js` (`server/railway.json`)
- Client: static build via `npm run build` (Vite outputs to `client/dist/`)
- Server restart policy: ON_FAILURE, max 10 retries (`server/railway.json`)

---

*Stack analysis: 2026-04-17*
