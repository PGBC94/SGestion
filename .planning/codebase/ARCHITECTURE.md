# Architecture

**Analysis Date:** 2026-04-17

## Pattern Overview

**Overall:** Full-stack monorepo with a strict separation between a REST + WebSocket API server and a React SPA client.

**Key Characteristics:**
- Server follows a **Module-per-Feature** pattern: each domain (auth, projects, tasks, bugs, checklists, labels, time-logs) owns its own `routes → controller → service` triad under `server/src/modules/`
- Client follows a **Store-per-Domain** pattern: each domain has a dedicated Zustand store that wraps API calls and holds in-memory state
- No shared code between workspaces — client and server communicate exclusively via HTTP REST and Socket.IO
- Authorization is enforced at the service layer, not only at the route level (membership checks occur inside service functions)
- Schema-first validation via Zod at the controller layer on both sides (server validates request bodies; client mirrors enums from `client/src/constants/enums.js`)

## Layers

**Routes Layer (Server):**
- Purpose: Declare HTTP endpoints, apply middleware, delegate to controller functions
- Location: `server/src/modules/<feature>/<feature>.routes.js`
- Contains: `express.Router()` instances, `authenticate` middleware attachment
- Depends on: `server/src/middlewares/auth.middleware.js`, controller
- Used by: `server/src/app.js` (mounted with `app.use(...)`)

**Controller Layer (Server):**
- Purpose: Parse and validate request bodies with Zod, call service functions, send HTTP responses, forward errors to global error handler via `next(err)`
- Location: `server/src/modules/<feature>/<feature>.controller.js`
- Contains: Zod schemas, `validate()` helper, exported handler functions
- Depends on: service layer
- Used by: routes layer

**Service Layer (Server):**
- Purpose: Contain all business logic, authorization checks, and Prisma database calls
- Location: `server/src/modules/<feature>/<feature>.service.js`
- Contains: `getMember()` helpers, `require*()` guard functions, Prisma queries, `prisma.$transaction()` usage
- Depends on: `server/src/lib/prisma.js`
- Used by: controller layer

**Middleware Layer (Server):**
- Purpose: Cross-cutting request processing
- Location: `server/src/middlewares/auth.middleware.js`
- Contains: `authenticate` — verifies Bearer JWT, populates `req.user = { sub, role }`
- Depends on: `server/src/config/env.js`
- Used by: all protected route files

**Config Layer (Server):**
- Purpose: Validated environment variable access and singleton infrastructure clients
- Location: `server/src/config/env.js`, `server/src/lib/prisma.js`, `server/src/lib/socket.js`
- Contains: Zod-validated `env` object, Prisma singleton, Socket.IO instance registry (`setIO` / `getIO`)
- Depends on: nothing else in the project
- Used by: all other server layers

**API Module Layer (Client):**
- Purpose: Thin wrappers around the shared Axios instance; one file per domain
- Location: `client/src/api/<feature>.api.js`
- Contains: Named exports for each REST call (e.g., `getTasks`, `createTask`)
- Depends on: `client/src/api/axios.js`
- Used by: Zustand stores and directly by page components for non-store reads

**Store Layer (Client):**
- Purpose: Domain-scoped state management and async action dispatch; wraps API module calls
- Location: `client/src/stores/use<Domain>Store.js`
- Contains: Zustand `create()` store with state slices and action functions
- Depends on: API module layer
- Used by: page components and kanban components

**Pages Layer (Client):**
- Purpose: Route-level components; orchestrate stores and components for a full view
- Location: `client/src/pages/<Name>Page.jsx`
- Contains: `useEffect` for data loading, store reads, layout composition
- Depends on: stores, components, API modules (occasionally direct)
- Used by: `client/src/App.jsx` router

**Components Layer (Client):**
- Purpose: Reusable UI building blocks, organized by domain or layout concern
- Location: `client/src/components/kanban/`, `client/src/components/layout/`
- Contains: Presentational and connected components (read from stores via hooks)
- Depends on: stores, API modules, `client/src/constants/enums.js`
- Used by: page components

## Data Flow

**HTTP Request (authenticated):**

1. Client `<Feature>.api.js` calls `api.get/post/patch/delete(...)` via the Axios instance in `client/src/api/axios.js`
2. Axios request interceptor attaches `Authorization: Bearer <accessToken>` from `localStorage`
3. Express receives the request; global middleware runs (Helmet, CORS, rate limiter, body parser)
4. Matched router applies `authenticate` middleware → verifies JWT → populates `req.user`
5. Controller handler validates body with Zod `safeParse`; throws 422 on failure
6. Controller calls service function, passing `req.user.sub` (userId) and parsed data
7. Service calls `getMember()` to verify project membership, then executes Prisma query
8. Service returns data → controller sends `res.json(data)` or `res.status(2xx).send()`
9. Axios response interceptor passes data through; on 401 it attempts token refresh using `localStorage.getItem('refreshToken')`, queues concurrent requests, retries once
10. Store action receives resolved data and updates Zustand state slice
11. React components re-render via store subscription

**Token Refresh Flow:**

1. Any 401 response triggers the Axios response interceptor in `client/src/api/axios.js`
2. `POST /api/auth/refresh` is called with the stored refresh token
3. On success: new access token saved to `localStorage`, queued requests retried
4. On failure: tokens cleared, user redirected to `/login`

**Real-time (Socket.IO):**

1. On login/register, `useAuthStore.setAuth()` calls `connectSocket(accessToken)` from `client/src/lib/socket.js`
2. Client socket authenticates with `auth: { token: accessToken }` in handshake
3. Server `index.js` verifies token in `io.use()` middleware, stores `socket.userId`
4. Client emits `join:project` / `leave:project` to subscribe to project rooms
5. Server can broadcast to `project:<id>` room via `getIO()` from `server/src/lib/socket.js`
6. On logout, `disconnectSocket()` tears down the socket and `useAuthStore.logout()` clears tokens

**Optimistic UI (Kanban drag & drop):**

1. `KanbanBoard.jsx` calls `useTaskStore.moveTask()` immediately on drag end (local state update)
2. `updateTaskStatus()` and `reorderTasks()` API calls are made asynchronously
3. On error, `fetchTasks(projectId)` is called to revert the optimistic state

**State Management:**

- All client state is held in Zustand stores (no React Context, no Redux)
- `useAuthStore` — auth tokens, current user, socket connect/disconnect lifecycle
- `useProjectStore` — projects list, `currentProject`
- `useTaskStore` — `tasksByProject` (keyed by projectId), `selectedTaskId`, `fullTask`, filters
- `useBugStore`, `useLabelStore`, `useTimeStore` — domain-specific state following the same pattern

## Key Abstractions

**Module Triad (Server):**
- Purpose: Encapsulate an entire domain feature; each module is self-contained
- Examples: `server/src/modules/auth/`, `server/src/modules/tasks/`, `server/src/modules/projects/`
- Pattern: `<feature>.routes.js` → `<feature>.controller.js` → `<feature>.service.js`

**Guard Functions (Server):**
- Purpose: Enforce membership/ownership at the service layer; throw errors with HTTP status codes
- Examples: `requireMember(member)`, `requireOwnerOrAdmin(member)`, `requireOwner(member)` — present in `projects.service.js` and `tasks.service.js`
- Pattern: Accept the result of a `getMember()` lookup; throw `{ message, status }` error if check fails

**Zod Validator Helper (Server):**
- Purpose: Standardize validation errors across all controllers
- Examples: `validate(schema, data)` in `auth.controller.js`, `tasks.controller.js`
- Pattern: `schema.safeParse(data)` → if invalid, throw `{ status: 422, details: fieldErrors }`

**Axios Singleton (Client):**
- Purpose: Single configured HTTP client with auth header injection and token refresh logic
- Location: `client/src/api/axios.js`
- Pattern: All API modules import this singleton; never create their own Axios instances

**Socket Singleton (Client):**
- Purpose: Single Socket.IO connection managed outside React lifecycle
- Location: `client/src/lib/socket.js`
- Pattern: `connectSocket(token)` / `disconnectSocket()` called by `useAuthStore`; `getSocket()` for component use

**Zustand Domain Store:**
- Purpose: Combine async API calls with synchronous state mutations in one place
- Examples: `client/src/stores/useTaskStore.js`, `client/src/stores/useProjectStore.js`
- Pattern: Store exports action functions that call the API module then `set()` updated state

## Entry Points

**Server HTTP:**
- Location: `server/src/index.js`
- Triggers: `node src/index.js` (production) / `nodemon src/index.js` (dev via `npm run dev --workspace=server`)
- Responsibilities: Creates HTTP server from Express app, initializes Socket.IO with JWT middleware, starts listening on `env.PORT`

**Server Express App:**
- Location: `server/src/app.js`
- Triggers: Imported by `server/src/index.js`
- Responsibilities: Registers all global middleware (Helmet, CORS, rate limiter, body parser), mounts all module routers, defines 404 and global error handlers

**Client:**
- Location: `client/src/main.jsx`
- Triggers: Vite dev server or built static files served by CDN/server
- Responsibilities: Renders `<App />` into `#root` DOM node

**Client Router:**
- Location: `client/src/App.jsx`
- Triggers: Browser navigation
- Responsibilities: Loads auth from `localStorage` on mount; defines public routes (`/login`, `/register`), protected routes wrapped in `<ProtectedRoute>` and `<AppLayout>`

## Error Handling

**Strategy:** Errors are plain JS objects with a `status` property thrown from service/controller layers, caught with `try/catch` in controllers and forwarded to Express's global error handler via `next(err)`.

**Patterns:**
- Service functions throw `{ message, status }` errors for 401, 403, 404, 409
- Controllers throw `{ message, status: 422, details }` on Zod validation failure
- `server/src/app.js` global error handler: in production, 500 messages are replaced with a generic string; `err.details` is forwarded if present
- Client: `axios.js` handles 401 globally (token refresh/redirect); other errors surface as `err.response?.data?.error` in page components

## Cross-Cutting Concerns

**Logging:** `console.log` / `console.error` only; no structured logging library. Socket connect/disconnect events logged in `server/src/index.js`. Env validation errors logged in `server/src/config/env.js`.

**Validation:** Zod at both layers — server validates request bodies in controllers; client mirrors domain enums in `client/src/constants/enums.js` for UI logic (no runtime request validation on the client).

**Authentication:** JWT Bearer tokens (short-lived access token + long-lived refresh token stored in `localStorage`). Server verifies via `authenticate` middleware applied per-router in every module routes file. Socket.IO authenticates via `auth.token` in handshake.

**Authorization:** Project-scoped membership checks performed at service layer using `getMember(projectId, userId)` + guard functions. Role hierarchy: `OWNER > ADMIN > MEMBER > VIEWER`. Delete operations require `OWNER` or `ADMIN`; read/write operations require any membership.

**Environment Config:** All server config is validated at startup via Zod schema in `server/src/config/env.js`; process exits if required vars are missing. Client config is via Vite env vars (`VITE_API_URL`).

---

*Architecture analysis: 2026-04-17*
