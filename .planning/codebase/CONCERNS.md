# Codebase Concerns

**Analysis Date:** 2026-04-17

## Tech Debt

**`getMember`/`requireMember` copy-pasted across every service module:**
- Issue: The same `getMember`, `requireMember`, `requireOwnerOrAdmin`, and `getTaskAndValidateMember` helper functions are duplicated verbatim in all six service files.
- Files: `server/src/modules/projects/projects.service.js`, `server/src/modules/tasks/tasks.service.js`, `server/src/modules/bugs/bugs.service.js`, `server/src/modules/checklists/checklists.service.js`, `server/src/modules/labels/labels.service.js`, `server/src/modules/time-logs/time-logs.service.js`
- Impact: Any change to membership-check logic (e.g., adding soft-delete, role expansion) must be applied to all six files independently. A missed update creates an authorization inconsistency.
- Fix approach: Extract to `server/src/lib/permissions.js` and import from all service files.

**Enum values duplicated between server validation schemas and client constants:**
- Issue: Enum strings like `'BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'` are hardcoded inside `tasks.controller.js` Zod schemas AND mirrored in `client/src/constants/enums.js`. Prisma schema is the third source of truth.
- Files: `server/src/modules/tasks/tasks.controller.js` (lines 7, 18, 25), `client/src/constants/enums.js`
- Impact: Adding a new status or renaming one requires three-file updates with no compile-time check that they are in sync.
- Fix approach: Generate or share enum definitions from the Prisma schema (e.g., via `prisma-zod-generator` or a shared constants package).

**`refreshTokenExpiresAt()` hardcodes 7 days instead of reading `JWT_REFRESH_EXPIRES_IN`:**
- Issue: The function at `server/src/modules/auth/auth.service.js:18` computes expiry as `Date.now() + 7 * 24 * 60 * 60 * 1000` regardless of `env.JWT_REFRESH_EXPIRES_IN`.
- Files: `server/src/modules/auth/auth.service.js`
- Impact: Changing `JWT_REFRESH_EXPIRES_IN` in the environment has no effect on the database-stored expiry date, only on the JWT claim — token revocation checks will use the wrong expiry.
- Fix approach: Parse `env.JWT_REFRESH_EXPIRES_IN` using a duration library (e.g., `ms`) or compute from the JWT payload's `exp` claim after signing.

**`useBugStore` is defined but never used:**
- Issue: `client/src/stores/useBugStore.js` is a complete Zustand store for bug CRUD, but no component imports it. Bug operations are performed directly via `bugsApi` calls inside `BugSection.jsx`.
- Files: `client/src/stores/useBugStore.js`, `client/src/components/kanban/BugSection.jsx`
- Impact: Dead code that inflates bundle and causes confusion about which pattern to follow when adding new bug functionality.
- Fix approach: Either wire `BugSection.jsx` to use `useBugStore`, or delete the store and consolidate the pattern to direct API calls.

**`/api/socket-test` debug endpoint left in production app:**
- Issue: `server/src/app.js:63` exposes an unauthenticated `GET /api/socket-test` route that reveals internal socket initialization state.
- Files: `server/src/app.js`
- Impact: Minor information disclosure; non-zero attack surface for probing server state. Not appropriate for production.
- Fix approach: Remove or gate behind authentication and an `NODE_ENV !== 'production'` guard.

**`TimePage.jsx` filters time logs entirely in the client:**
- Issue: `client/src/pages/TimePage.jsx` fetches all time logs for a project then applies date-range filtering in JavaScript (`filtered = logs.filter(...)`).
- Files: `client/src/pages/TimePage.jsx`
- Impact: For projects with long history, all records are loaded over the network and held in memory before any filter is applied. Will degrade as project time history grows.
- Fix approach: Add `dateFrom`/`dateTo` query parameters to `GET /api/projects/:projectId/time-logs` and filter server-side in Prisma.

**`BugsPage.jsx` fetches all tasks then filters client-side for bugs:**
- Issue: `client/src/pages/BugsPage.jsx:17` calls `getTasks(projectId)` — which returns every task — then filters to `t.bug` in memory.
- Files: `client/src/pages/BugsPage.jsx`
- Impact: Unnecessary data transfer grows proportionally with task count. Severity/status filtering is also pure client-side.
- Fix approach: Add a `type=BUG` filter to the tasks endpoint or create a dedicated `/api/projects/:id/bugs` aggregation endpoint.

**`handleFilterChange` in `BoardPage` is defined but has no effect:**
- Issue: `client/src/pages/BoardPage.jsx:21` defines `handleFilterChange` which calls `fetchTasks(id)`, but this function is passed to `<TaskFilters>` as a prop — however `KanbanBoard.jsx` already re-fetches via its own `useEffect` watching filter state. The callback is redundant and may trigger duplicate fetches.
- Files: `client/src/pages/BoardPage.jsx`, `client/src/components/kanban/TaskFilters.jsx`
- Impact: Possible double-fetch on filter changes; misleading code path.
- Fix approach: Remove `handleFilterChange` from `BoardPage` and rely solely on `KanbanBoard`'s reactive `useEffect`.

---

## Security Considerations

**`VIEWER` project role is never enforced:**
- Risk: The schema defines a `VIEWER` role for project members (`server/prisma/schema.prisma:55`), and it can be assigned via `addMember`. However, no service checks for `VIEWER` permissions — the only guard is `requireMember` (membership exists) or `requireOwnerOrAdmin`. A VIEWER currently has write access to tasks, checklist items, bugs, and time logs.
- Files: `server/src/modules/tasks/tasks.service.js`, `server/src/modules/bugs/bugs.service.js`, `server/src/modules/checklists/checklists.service.js`
- Current mitigation: None — VIEWER equals MEMBER in practice.
- Recommendations: Either remove the VIEWER role from the schema/enum until it is implemented, or add `requireNotViewer` checks to all write operations.

**`updateLog` and `deleteLog` allow any project member to modify other users' time logs:**
- Risk: `server/src/modules/time-logs/time-logs.service.js:92` (`updateLog`) only checks that the caller is a project member, not that they own the log. Any MEMBER can overwrite or delete time entries created by other users.
- Files: `server/src/modules/time-logs/time-logs.service.js` (lines 92–135)
- Current mitigation: None.
- Recommendations: Add `log.userId !== userId` ownership check to `updateLog` and `deleteLog` (matching the ownership check already present in `stopTimer` at line 71).

**JWT tokens stored in `localStorage` (XSS risk):**
- Risk: Both `accessToken` and `refreshToken` are stored in `localStorage` (`client/src/api/axios.js:10`, `client/src/stores/useAuthStore.js:10`). `localStorage` is accessible to any JavaScript running on the page, making tokens vulnerable to XSS attacks.
- Files: `client/src/api/axios.js`, `client/src/stores/useAuthStore.js`
- Current mitigation: Helmet sets security headers server-side, reducing XSS risk somewhat.
- Recommendations: Migrate refresh token to an `HttpOnly` cookie; keep access token in memory only (Zustand state, not localStorage). This is a known trade-off for SPAs but worth documenting as a deliberate decision.

**Refresh token is not rotated on use:**
- Risk: `server/src/modules/auth/auth.service.js:87` (`refresh`) verifies and uses the refresh token but does not delete the old token and issue a new one. A stolen refresh token remains valid for its full 7-day lifetime.
- Files: `server/src/modules/auth/auth.service.js`
- Current mitigation: Tokens are stored in the DB and checked for existence, so explicit logout invalidates them.
- Recommendations: Implement refresh token rotation — delete old token and issue a new one on each `/auth/refresh` call.

**No per-route rate limiting on auth endpoints:**
- Risk: The global rate limiter (`server/src/app.js:31`) applies 100 requests per 15-minute window across all routes. There is no stricter limit on `/api/auth/login` or `/api/auth/register`, making brute-force and credential stuffing relatively easy.
- Files: `server/src/app.js`, `server/src/modules/auth/auth.routes.js`
- Current mitigation: Global rate limit of 100 req/15min.
- Recommendations: Add a stricter per-IP limiter (e.g., 10 req/15min) scoped to `/api/auth/login` and `/api/auth/register`.

---

## Known Bugs

**Active timer elapsed time resets to 0 on page refresh:**
- Symptoms: When a user starts a timer and refreshes the browser, the elapsed display in the Navbar and `TimeSection` resets to 0 instead of resuming from the actual start time.
- Files: `client/src/stores/useTimeStore.js`, `client/src/components/layout/Navbar.jsx`
- Trigger: `useTimeStore` initializes `elapsed: 0` and `activeLog: null` on every mount. There is no persistence or hydration from the server.
- Workaround: None visible. The server correctly stores `startedAt`, so the data exists but is not used to restore client state.
- Fix approach: On app load in `ProtectedRoute` or `AppLayout`, call `GET /api/tasks/:id/time-logs` to detect any open log (`endedAt: null`) and call `useTimeStore.setActiveLog()` with the stored log.

**Drag-and-drop reorder does not reflect actual insertion position:**
- Symptoms: When dragging a task over another task in a different column, `insertIndex` is calculated against `targetColumnTasks` which excludes the dragged task — but `over.id` may be a task that is no longer in `targetColumnTasks` at that index. The result is that the task is often appended to the end rather than inserted at the hovered position.
- Files: `client/src/components/kanban/KanbanBoard.jsx` (lines 81–95)
- Trigger: Drag task A over task B in a different column.

---

## Performance Bottlenecks

**`reorderTasks` issues one UPDATE per task in a loop (N+1 writes):**
- Problem: `server/src/modules/tasks/tasks.service.js:174` wraps individual `prisma.task.update()` calls inside `prisma.$transaction()`. While atomic, it still sends N separate SQL statements for N tasks being reordered.
- Files: `server/src/modules/tasks/tasks.service.js`
- Cause: Prisma does not batch individual `update` calls in a transaction; each is a round-trip.
- Improvement path: Use `prisma.$executeRaw` with a single `UPDATE ... SET order = CASE id WHEN ... END` bulk statement, or restructure to minimize reorder scope (only reorder the affected column).

**`reorderItems` (checklist) has the same N-write pattern:**
- Problem: `server/src/modules/checklists/checklists.service.js:67` uses the same `$transaction(updates.map(update))` pattern.
- Files: `server/src/modules/checklists/checklists.service.js`

**No database indexes on common query fields:**
- Problem: `server/prisma/schema.prisma` defines no explicit `@@index` directives. High-frequency queries filter on `Task.projectId`, `Task.status`, `Task.assigneeId`, `TimeLog.taskId`, and `ProjectMember.userId` — all foreign keys without guaranteed index coverage beyond the FK constraint.
- Files: `server/prisma/schema.prisma`
- Improvement path: Add `@@index([projectId])`, `@@index([projectId, status])` on `Task`, `@@index([taskId])` on `TimeLog`, and `@@index([userId])` on `ProjectMember`.

---

## Fragile Areas

**Socket infrastructure initialized but emits nothing:**
- Files: `server/src/index.js`, `server/src/lib/socket.js`, `client/src/lib/socket.js`
- Why fragile: `socket.io` server is initialized, JWT auth middleware runs, and `join:project` / `leave:project` room management is wired. However, no service module calls `getIO().to(...).emit(...)`. The client connects and joins rooms but receives no real-time events. If Socket.IO emits are added later without understanding the existing room structure, rooms may be joined at the wrong lifecycle point.
- Safe modification: Add emits inside service functions (after DB writes). Import `getIO` from `server/src/lib/socket.js`. Emit to the project room: `getIO().to(`project:${projectId}`).emit('task:updated', task)`.
- Test coverage: None — no tests exist in the project.

**`loadFromStorage` sets `isAuthenticated: true` based solely on token existence, not validity:**
- Files: `client/src/stores/useAuthStore.js:23`
- Why fragile: On app boot, `loadFromStorage` reads `accessToken` from `localStorage` and sets `isAuthenticated: true` without verifying the token's expiry or signature. A user with an expired token will briefly see the authenticated layout before `getMe()` in `ProtectedRoute` fails.
- Safe modification: `ProtectedRoute` does call `getMe()` and the axios interceptor handles 401 → refresh, so the happy path recovers. But if refresh also fails, `window.location.href = '/login'` causes a full page reload rather than a React Router navigation.

**Optimistic drag-and-drop revert calls `fetchTasks` (full refetch):**
- Files: `client/src/components/kanban/KanbanBoard.jsx:101`
- Why fragile: On drag-end error, the catch block calls `fetchTasks(projectId)` to revert — this works but causes a visible flash as all columns re-render. Zustand state is also not cleared before the fetch completes, potentially leaving stale `activeTask` state.

---

## Missing Critical Features

**No API routes for Comments, Notifications, or ChatMessages:**
- Problem: The Prisma schema and migration `20260416102730_fase3_comments_notifications_chat/migration.sql` define and create `Comment`, `Notification`, and `ChatMessage` tables, but there are no corresponding server modules, routes, controllers, or services.
- Blocks: Comments on tasks, in-app notifications for assignments/status changes, and project chat are entirely non-functional despite the DB being ready.
- Files: `server/prisma/schema.prisma` (lines 217–254), `server/prisma/migrations/20260416102730_*`

**No avatar upload or user profile management:**
- Problem: `User.avatar` field exists in the schema but there is no endpoint to set it. The UI falls back to first-letter initials throughout.
- Files: `server/prisma/schema.prisma:73`, `client/src/components/layout/Navbar.jsx:62`

---

## Test Coverage Gaps

**Zero test files exist anywhere in the project:**
- What's not tested: All server business logic (auth, project membership, task CRUD, time tracking), all client stores, all API modules.
- Files: Entire `server/src/` and `client/src/` trees.
- Risk: Any regression in authorization logic (membership checks, role guards), token handling, or drag-and-drop reorder goes undetected before production.
- Priority: High — particularly for `server/src/modules/auth/auth.service.js` (token refresh, expiry), `server/src/modules/tasks/tasks.service.js` (reorder authorization), and `server/src/modules/projects/projects.service.js` (member role enforcement).

---

*Concerns audit: 2026-04-17*
