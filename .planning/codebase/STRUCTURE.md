# Codebase Structure

**Analysis Date:** 2026-04-17

## Directory Layout

```
SGestion/                          # Monorepo root
├── package.json                   # Workspace root — npm workspaces ["client","server"]
├── package-lock.json
├── client/                        # React SPA (Vite + React 19)
│   ├── package.json
│   ├── public/                    # Static assets served at root
│   ├── src/
│   │   ├── main.jsx               # Entry point — renders <App /> into #root
│   │   ├── App.jsx                # Router definition, auth bootstrap
│   │   ├── api/                   # HTTP API modules (one file per domain)
│   │   ├── stores/                # Zustand stores (one file per domain)
│   │   ├── pages/                 # Route-level page components
│   │   ├── components/
│   │   │   ├── kanban/            # Kanban board and task UI components
│   │   │   └── layout/            # App shell components (Navbar, Sidebar, AppLayout)
│   │   ├── constants/
│   │   │   └── enums.js           # Domain enums + UI label/color maps
│   │   └── lib/
│   │       └── socket.js          # Socket.IO singleton (connect/disconnect/get)
└── server/                        # Express API server (Node.js ESM)
    ├── package.json
    ├── prisma/
    │   └── migrations/            # Ordered Prisma migration SQL files
    └── src/
        ├── index.js               # Entry point — HTTP server + Socket.IO init
        ├── app.js                 # Express app — middleware + route mounting
        ├── config/
        │   └── env.js             # Zod-validated environment variables (exported as `env`)
        ├── lib/
        │   ├── prisma.js          # Prisma singleton client
        │   └── socket.js          # Socket.IO instance registry (setIO / getIO)
        ├── middlewares/
        │   └── auth.middleware.js # `authenticate` — Bearer JWT verification
        └── modules/               # Feature modules (one directory per domain)
            ├── auth/
            ├── bugs/
            ├── checklists/
            ├── labels/
            ├── projects/
            ├── tasks/
            └── time-logs/
```

## Directory Purposes

**`server/src/modules/<feature>/`:**
- Purpose: Self-contained domain module. Each module owns its routing, input validation, and business logic.
- Contains: Three files — `<feature>.routes.js`, `<feature>.controller.js`, `<feature>.service.js`
- Key files:
  - `server/src/modules/auth/auth.routes.js` — public + protected auth endpoints
  - `server/src/modules/tasks/tasks.service.js` — task CRUD + reorder + label management
  - `server/src/modules/projects/projects.service.js` — project CRUD + member management

**`server/src/config/`:**
- Purpose: Infrastructure configuration. All environment access goes through here.
- Contains: `env.js` — Zod schema parsed at process startup; process exits on invalid config.
- Key files: `server/src/config/env.js`

**`server/src/lib/`:**
- Purpose: Shared singletons and low-level utilities used across modules.
- Contains: Prisma client, Socket.IO instance registry.
- Key files: `server/src/lib/prisma.js`, `server/src/lib/socket.js`

**`server/src/middlewares/`:**
- Purpose: Express middleware applied per-router or globally.
- Contains: `auth.middleware.js` — verifies JWT, populates `req.user = { sub, role }`
- Key files: `server/src/middlewares/auth.middleware.js`

**`server/prisma/migrations/`:**
- Purpose: Ordered migration history for PostgreSQL schema.
- Contains: Four timestamped migration directories with `migration.sql` files.
- Generated: Yes (by `prisma migrate dev`). Committed: Yes.

**`client/src/api/`:**
- Purpose: Thin domain-scoped wrappers over the shared Axios instance. All HTTP calls go through files in this directory.
- Contains: One file per domain — named exports for each REST operation.
- Key files:
  - `client/src/api/axios.js` — Axios singleton with auth interceptor and token refresh logic
  - `client/src/api/tasks.api.js`, `client/src/api/projects.api.js`, `client/src/api/auth.api.js`

**`client/src/stores/`:**
- Purpose: Global client state and async action dispatch using Zustand.
- Contains: One `use<Domain>Store.js` per domain.
- Key files:
  - `client/src/stores/useAuthStore.js` — auth state, socket lifecycle
  - `client/src/stores/useTaskStore.js` — tasks keyed by projectId, filters, selected task
  - `client/src/stores/useProjectStore.js`, `useTimeStore.js`, `useBugStore.js`, `useLabelStore.js`

**`client/src/pages/`:**
- Purpose: Route-level components. One file per application view.
- Contains: `LoginPage.jsx`, `RegisterPage.jsx`, `ProjectsPage.jsx`, `BoardPage.jsx`, `BugsPage.jsx`, `TimePage.jsx`
- Key files: `client/src/pages/BoardPage.jsx` — main Kanban view, composes `KanbanBoard`, `TaskFilters`, `TaskDetail`

**`client/src/components/kanban/`:**
- Purpose: Kanban board feature components. Handle drag-and-drop, task detail, filters.
- Contains: `KanbanBoard.jsx`, `KanbanColumn.jsx`, `TaskCard.jsx`, `TaskDetail.jsx`, `TaskFilters.jsx`, `BugSection.jsx`, `ChecklistSection.jsx`, `LabelsSection.jsx`, `TimeSection.jsx`
- Key files: `client/src/components/kanban/KanbanBoard.jsx` — orchestrates `@dnd-kit` drag-and-drop with optimistic state

**`client/src/components/layout/`:**
- Purpose: Application shell — persistent UI surrounding route content.
- Contains: `AppLayout.jsx` (Navbar + Sidebar + `<Outlet>`), `Navbar.jsx`, `Sidebar.jsx`

**`client/src/constants/`:**
- Purpose: Shared domain constants and UI display maps. Single source of truth for enum values on the client.
- Contains: `enums.js` — `TaskStatus`, `TaskType`, `Priority`, `BugStatus`, `ProjectRole`, `ProjectStatus`, `KANBAN_COLUMNS`, label/color maps
- Key files: `client/src/constants/enums.js`

**`client/src/lib/`:**
- Purpose: Client-side shared utilities and singletons.
- Contains: `socket.js` — Socket.IO connection singleton (`connectSocket`, `disconnectSocket`, `getSocket`)

## Key File Locations

**Entry Points:**
- `server/src/index.js` — Node.js server startup (HTTP + Socket.IO)
- `server/src/app.js` — Express application configuration and route mounting
- `client/src/main.jsx` — React DOM render
- `client/src/App.jsx` — React Router tree and auth bootstrap

**Configuration:**
- `server/src/config/env.js` — All server environment variables (Zod-validated)
- `server/src/lib/prisma.js` — Prisma client singleton
- `package.json` — Workspace root scripts (`dev`, `build`, `db:*`)
- `server/package.json` — Server dependencies and scripts
- `client/package.json` — Client dependencies and scripts

**Core Logic:**
- `server/src/modules/tasks/tasks.service.js` — Task CRUD, reorder, labels (most complex service)
- `server/src/modules/projects/projects.service.js` — Project lifecycle + member management
- `server/src/modules/auth/auth.service.js` — JWT generation, bcrypt, refresh token DB management
- `client/src/api/axios.js` — Token refresh interceptor (critical client-side logic)
- `client/src/components/kanban/KanbanBoard.jsx` — Optimistic drag-and-drop orchestration

**Schema/Migrations:**
- `server/prisma/migrations/20260416061947_auth/migration.sql` — User, RefreshToken
- `server/prisma/migrations/20260416065333_projects/migration.sql` — Project, ProjectMember
- `server/prisma/migrations/20260416075433_fase2_tasks_bugs_time_labels/migration.sql` — Task, ChecklistItem, Bug, TimeLog, Label, TaskLabel
- `server/prisma/migrations/20260416102730_fase3_comments_notifications_chat/migration.sql` — Comment, Notification, ChatMessage (schema present, modules not yet implemented)

## Naming Conventions

**Server module files:**
- Pattern: `<feature>.<layer>.js` where `<layer>` is `routes`, `controller`, or `service`
- Examples: `auth.routes.js`, `tasks.controller.js`, `projects.service.js`
- Multi-word features use kebab-case: `time-logs.routes.js`, directory `time-logs/`

**Client API files:**
- Pattern: `<feature>.api.js`
- Examples: `tasks.api.js`, `projects.api.js`, `timeLogs.api.js`
- Note: directory is kebab-case (`time-logs`), but the JS file uses camelCase (`timeLogs.api.js`)

**Client store files:**
- Pattern: `use<Domain>Store.js` (PascalCase domain)
- Examples: `useTaskStore.js`, `useAuthStore.js`, `useTimeStore.js`

**Client page files:**
- Pattern: `<Name>Page.jsx` (PascalCase)
- Examples: `BoardPage.jsx`, `ProjectsPage.jsx`, `LoginPage.jsx`

**Client component files:**
- Pattern: `<Name>.jsx` (PascalCase)
- Examples: `KanbanBoard.jsx`, `TaskCard.jsx`, `AppLayout.jsx`

**Directories:**
- Server modules: kebab-case — `time-logs/`, `projects/`
- Client pages/components: PascalCase ignored at directory level; directories use lowercase — `kanban/`, `layout/`

## Where to Add New Code

**New server domain feature (e.g., `comments`):**
1. Create directory: `server/src/modules/comments/`
2. Add three files following the module triad:
   - `server/src/modules/comments/comments.routes.js` — router + `router.use(authenticate)` + endpoint definitions
   - `server/src/modules/comments/comments.controller.js` — Zod schemas, `validate()` helper, exported handlers
   - `server/src/modules/comments/comments.service.js` — Prisma calls, `getMember()` guards
3. Mount in `server/src/app.js`: `app.use('/api', commentsRoutes)`

**New client domain feature:**
1. Add API module: `client/src/api/comments.api.js` — import `api` from `./axios.js`, export named functions
2. Add Zustand store: `client/src/stores/useCommentStore.js` — `create()` with state + actions calling the API module
3. Add page if needed: `client/src/pages/CommentsPage.jsx`
4. Register route in `client/src/App.jsx` inside the `<ProtectedRoute>` / `<AppLayout>` wrapper

**New page (no new domain):**
- Implementation: `client/src/pages/<Name>Page.jsx`
- Register in: `client/src/App.jsx` under the existing protected route block

**New reusable UI component:**
- Kanban/task related: `client/src/components/kanban/<Name>.jsx`
- Shell/navigation related: `client/src/components/layout/<Name>.jsx`
- No barrel `index.js` files — import directly by file path

**Utilities (client):**
- Shared helpers: `client/src/lib/<name>.js`

**New enum or display constant:**
- Add to: `client/src/constants/enums.js`

**Database schema change:**
- Run: `npm run db:migrate --workspace=server` (creates new migration in `server/prisma/migrations/`)
- Then: `npm run db:generate --workspace=server` to regenerate Prisma client

## Special Directories

**`server/prisma/migrations/`:**
- Purpose: Prisma migration history for PostgreSQL
- Generated: Yes (migration SQL auto-generated by Prisma)
- Committed: Yes — must be committed and never manually edited

**`node_modules/` (root, client, server):**
- Purpose: npm workspace package installs
- Generated: Yes
- Committed: No

**`client/dist/`:**
- Purpose: Vite production build output
- Generated: Yes (via `npm run build`)
- Committed: No

**`.planning/codebase/`:**
- Purpose: Architecture and convention reference documents for AI-assisted development
- Generated: Yes (by GSD mapper commands)
- Committed: Yes

---

*Structure analysis: 2026-04-17*
