# Coding Conventions

**Analysis Date:** 2026-04-17

## Naming Patterns

**Files:**
- React components: PascalCase `.jsx` — `TaskCard.jsx`, `KanbanBoard.jsx`, `AppLayout.jsx`
- React pages: PascalCase `.jsx` — `LoginPage.jsx`, `ProjectsPage.jsx`, `BoardPage.jsx`
- Server modules: kebab-case directories, `noun.role.js` pattern — `auth.controller.js`, `tasks.service.js`, `auth.routes.js`
- API client modules: camelCase noun + `.api.js` suffix — `tasks.api.js`, `projects.api.js`, `auth.api.js`
- Zustand stores: camelCase with `use` prefix + `.js` — `useAuthStore.js`, `useTaskStore.js`
- Utility/lib files: camelCase noun — `prisma.js`, `socket.js`
- Config files: camelCase noun — `env.js`
- Constants file: camelCase noun — `enums.js`

**Functions:**
- Server controllers: camelCase verbs — `register`, `login`, `getTasks`, `createTask`, `updateStatus`
- Server services: camelCase verbs matching HTTP semantics — `createProject`, `getUserProjects`, `getProjectById`
- React components: PascalCase default exports — `export default function KanbanBoard({ projectId })`
- Helper sub-components (within same file): PascalCase — `function Avatar({ user })`, `function EditableField(...)`
- Zustand store actions: camelCase verbs — `fetchTasks`, `createTask`, `moveTask`, `setSelectedTask`
- Guard/require helpers: `require` prefix — `requireMember`, `requireTask`, `requireOwnerOrAdmin`, `requireOwner`
- Generator helpers: `generate` prefix — `generateAccessToken`, `generateRefreshToken`

**Variables:**
- camelCase throughout (`accessToken`, `refreshToken`, `tasksByProject`)
- Boolean flags: descriptive — `isAuthenticated`, `isRefreshing`, `isDragging`
- Short locals accepted in callbacks — `s` for store state, `t` for task, `u` for update, `tx` for transaction

**Constants:**
- SCREAMING_SNAKE_CASE for module-level constants — `SALT_ROUNDS`, `KANBAN_COLUMNS`, `TABS`, `COLOR_OPTIONS`
- Enum-style objects: PascalCase object name, SCREAMING_SNAKE_CASE keys — `TaskStatus.IN_PROGRESS`, `Priority.CRITICAL`
- Display label maps: SCREAMING_SNAKE_CASE with `_LABELS` suffix — `TASK_TYPE_LABELS`, `PRIORITY_LABELS`, `BUG_STATUS_LABELS`
- Color maps: SCREAMING_SNAKE_CASE with `_COLORS` suffix — `TASK_TYPE_COLORS`, `PRIORITY_COLORS`

**Types/Schemas:**
- Zod schemas: camelCase + `Schema` suffix — `registerSchema`, `createTaskSchema`, `reorderSchema`
- ESLint rule: unused vars allowed if name matches `^[A-Z_]` (uppercase constants)

## Code Style

**Formatting:**
- No Prettier config detected — formatting is enforced implicitly through ESLint
- Single quotes for strings throughout both workspaces
- Trailing commas in multiline objects/arrays
- 2-space indentation
- Arrow functions for short expressions; named `function` declarations for exported handlers and component definitions
- Semicolons omitted (no-semicolon style)

**Linting (Client):**
- Config: `client/eslint.config.js`
- Base: `@eslint/js` recommended
- Plugins: `eslint-plugin-react-hooks` (recommended), `eslint-plugin-react-refresh` (vite preset)
- Key rule: `no-unused-vars` as error, `varsIgnorePattern: '^[A-Z_]'`
- Targets: `**/*.{js,jsx}` (no TypeScript)
- Server has no ESLint config detected; linting only on client

## Import Organization

**Server (ES Modules, `"type": "module"`):**
1. Node built-ins (`createServer` from `http`)
2. Third-party packages (`express`, `bcrypt`, `jsonwebtoken`, `zod`)
3. Internal config/lib (`../../config/env.js`, `../../lib/prisma.js`)
4. Sibling service/controller (`./auth.service.js`)

**Client (ES Modules, `"type": "module"`):**
1. React core (`react`, `react-router-dom`)
2. Third-party packages (`@dnd-kit/*`, `zustand`)
3. Internal stores (`../../stores/useTaskStore.js`)
4. Internal API (`../../api/tasks.api.js`)
5. Internal components (`./KanbanColumn.jsx`, `./TaskCard.jsx`)
6. Constants (`../../constants/enums.js`)

**Path Aliases:**
- None configured. All imports use relative paths with explicit `.js` / `.jsx` extensions

**Import Style:**
- Server: namespace imports for services — `import * as authService from './auth.service.js'`
- Server: named imports for utilities — `import { prisma } from '../../lib/prisma.js'`
- Client: named imports for hooks/utilities — `import { useState, useEffect } from 'react'`
- Client: default imports for stores — `import useTaskStore from '../../stores/useTaskStore.js'`
- Client: namespace imports for API modules — `import * as tasksApi from '../api/tasks.api.js'`

## Error Handling

**Server pattern — throw enriched Error objects:**
```js
const err = new Error('Mensaje descriptivo.')
err.status = 404   // HTTP status code attached directly
err.details = ...  // Optional field-level details (from Zod flatten)
throw err
```
- Controllers catch all errors and forward to `next(err)`
- Global error handler in `server/src/app.js` reads `err.status ?? 500` and `err.details`
- In production, 500 errors return generic message; other statuses return `err.message`
- Prisma unique constraint violations caught by `e.code === 'P2002'` in service layer
- Auth middleware returns inline `res.status(401).json(...)` without calling `next`

**Client pattern — catch and surface to UI:**
```js
try {
  const data = await login(form)
  setAuth(data.user, data.accessToken, data.refreshToken)
  navigate('/projects')
} catch (err) {
  setError(err.response?.data?.error || 'Error al iniciar sesión.')
} finally {
  setLoading(false)
}
```
- Pages manage their own `error` string state, rendered inline in the form
- Axios interceptor handles 401 silently (token refresh) then rejects
- Optimistic store operations (e.g., drag & drop) revert by re-fetching on catch
- Silent catches accepted for non-critical loads: `.catch(() => {})`

**Validation pattern — Zod in controllers:**
```js
function validate(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) {
    const err = new Error('Datos de entrada inválidos.')
    err.status = 422
    err.details = result.error.flatten().fieldErrors
    throw err
  }
  return result.data
}
```
Each controller file defines its own local `validate()` helper (duplicated across modules). Schemas are defined as module-level constants above the controllers.

**Environment validation — Zod at startup:**
`server/src/config/env.js` validates all env vars with Zod at import time, calling `process.exit(1)` on failure with descriptive field-level error messages.

## Logging

**Framework:** `console` only (no logging library)

**Server patterns:**
- Socket lifecycle: `console.log('🔌 Socket conectado: ...')`, `console.log('🔌 Socket desconectado: ...')`
- Server start: `console.log('✅ Servidor corriendo en ...')`
- Env errors: `console.error('❌  Variables de entorno inválidas ...')`

**Client patterns:**
- Socket errors: `console.error('Socket connect error:', err.message)`
- No general-purpose logging in components or stores

## Comments

**When to Comment:**
- Section dividers in `app.js` use box-drawing characters: `// ─── Section Name ──────`
- Inline intent comments on non-obvious logic: `// 7 days from now`, `// Already exists, ignore`, `// Optimistic update for drag & drop`
- eslint-disable inline when necessary: `// eslint-disable-next-line react-hooks/exhaustive-deps`
- No JSDoc/TSDoc — project uses plain JavaScript without type annotations

## Function Design

**Server controllers:** Thin — validate input, call service, send response, forward errors. Single responsibility.

**Server services:** Domain logic only — authorization checks, business rules, database operations. No HTTP knowledge.

**Client store actions:** Async, call API then update local state via `set()`. Use `get()` to read current state before updating.

**React components:**
- Default exported; sub-components as named functions in same file when tightly coupled (e.g., `Avatar` in `TaskCard.jsx`, `EditableField` in `TaskDetail.jsx`)
- Props destructured in function signature
- Event handlers prefixed `handle` — `handleSubmit`, `handleCreate`, `handleDragEnd`, `handleClick`
- Loading and error state managed with `useState` per component

**Parameters:**
- Service functions receive primitives and plain objects, not request/response objects
- Common pattern: `(resourceId, userId, data)` — resource ID first, acting user second, payload last

**Return Values:**
- Services return plain Prisma query results or `void`
- API modules return `.then(r => r.data)` to unwrap axios response
- Store actions return the created/updated entity for caller use when relevant

## Module Design

**Exports:**
- Server modules: named exports (`export async function register(...)`)
- Client stores: single default export (`export default useAuthStore`)
- Client API modules: named exports, all arrow functions
- Client constants: named exports for both enum objects and display maps

**Barrel Files:** Not used. All imports go directly to the module file.

**Module boundaries:**
- Server: strict 3-layer — `routes.js` (routing + middleware) → `controller.js` (validation + HTTP) → `service.js` (business logic + DB)
- Client: stores consume API modules; components consume stores and API directly when needed

---

*Convention analysis: 2026-04-17*
