# Architecture Patterns

**Domain:** Scrum-focused project management SaaS — multi-tenant (Company/Org scoping), sprint lifecycle, productivity analytics
**Researched:** 2026-04-17
**Confidence:** HIGH — grounded in existing codebase + established PostgreSQL/Prisma/Node patterns

---

## Recommended Architecture

The existing codebase follows a proven Module-per-Feature pattern (`routes → controller → service`) on the server and Store-per-Domain on the client. The Scrum additions should extend this structure, not replace it. The three new concerns — multi-tenancy, sprint state machines, and analytics — each map cleanly to this pattern with specific data flow rules.

---

## Component Boundaries

### Server-Side Components

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `server/src/lib/permissions.js` | Unified membership + role guard functions; replaces copy-pasted helpers | All service files |
| `server/src/modules/companies/` | Company CRUD, company membership, company-scoped user listing | `permissions.js`, Prisma |
| `server/src/modules/teams/` | Team CRUD within a company, team membership management | `permissions.js`, Prisma |
| `server/src/modules/sprints/` | Sprint CRUD, state machine transitions, task-to-sprint assignment | `permissions.js`, Prisma, `socket.js` |
| `server/src/modules/backlog/` | Ordered product backlog, drag-to-prioritize, move-to-sprint | `permissions.js`, Prisma |
| `server/src/modules/acceptance/` | Acceptance Criteria per task, AC pass/fail state | `permissions.js`, Prisma |
| `server/src/modules/dod/` | Definition of Done templates per project, DoD completion check | `permissions.js`, Prisma |
| `server/src/modules/analytics/` | Velocity, commitment rate, quality pass rate computation | Prisma (read-only queries) |
| `server/src/modules/projects/` (extended) | Add `companyId` FK, add Scrum role enum to `ProjectMember` | All dependent modules |
| `server/src/modules/tasks/` (extended) | Add `sprintId`, `storyPoints`, `committedAt` fields | `sprints` module |

### Client-Side Components

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `client/src/stores/useCompanyStore.js` | Company context, current company, company membership | `companies.api.js` |
| `client/src/stores/useSprintStore.js` | Active sprint, sprint list, sprint transition actions | `sprints.api.js` |
| `client/src/stores/useBacklogStore.js` | Ordered backlog items, sprint assignment state | `backlog.api.js` |
| `client/src/stores/useAnalyticsStore.js` | Per-sprint and cumulative metric snapshots | `analytics.api.js` |
| `client/src/stores/useAcceptanceStore.js` | AC items per task, pass/fail state | `acceptance.api.js` |
| `client/src/pages/SprintPage.jsx` | Sprint board view (Kanban filtered to current sprint) | `useSprintStore`, `useTaskStore` |
| `client/src/pages/BacklogPage.jsx` | Ordered backlog with drag prioritization and sprint assignment | `useBacklogStore`, `useSprintStore` |
| `client/src/pages/AnalyticsPage.jsx` | Velocity charts, commitment rate table, quality rate per member | `useAnalyticsStore` |
| `client/src/components/sprint/SprintHeader.jsx` | Sprint status badge, start/complete controls, goal display | `useSprintStore` |
| `client/src/components/task/AcceptanceCriteria.jsx` | AC list with per-item pass/fail toggle | `useAcceptanceStore` |
| `client/src/components/task/DefinitionOfDone.jsx` | DoD checklist overlay before task marked DONE | `useTaskStore`, local state |

---

## Data Flow

### 1. Multi-Tenancy Scoping Flow

**Write path:**
```
Request → authenticate middleware (JWT → req.user.sub)
         → controller (validate body)
         → service: getCompanyMember(companyId, userId) → requireCompanyMember()
         → service: getProjectMember(projectId, userId) → requireScrumRole(roles)
         → Prisma query (all queries include companyId filter)
         → response
```

**Key rule:** Every resource query that touches Project, Sprint, Task, or Team data must include a `companyId` condition. This is enforced at the service layer — not by middleware — matching the existing pattern where `getMember` is called inside each service function.

**Tenant context propagation:**
- JWT payload carries `sub` (userId) only — no tenantId in token
- Company context is determined per-request from URL params (`/api/companies/:companyId/...`) or from a DB lookup of the requesting user's company membership
- Never trust tenant context from the client body; always derive from URL + DB membership check

### 2. Sprint State Machine Flow

**Sprint states:** `PLANNING → ACTIVE → COMPLETED`

**Valid transitions:**
```
PLANNING  → ACTIVE     (start sprint — SM or PO only; enforced in service)
ACTIVE    → COMPLETED  (complete sprint — SM or PO only; enforced in service)
PLANNING  → [deleted]  (cancel — SM only, no tasks assigned to sprint)
```

**Transition logic (service layer):**
```js
// sprints.service.js
async function startSprint(sprintId, userId) {
  const sprint = await prisma.sprint.findUnique(...)
  if (sprint.status !== 'PLANNING') throw { status: 409, message: 'Sprint already started.' }
  const hasActiveSprint = await prisma.sprint.findFirst({
    where: { projectId: sprint.projectId, status: 'ACTIVE' }
  })
  if (hasActiveSprint) throw { status: 409, message: 'A sprint is already active.' }
  // Validate requester has SCRUM_MASTER or PRODUCT_OWNER role
  // ...
  return prisma.sprint.update({ where: { id: sprintId }, data: { status: 'ACTIVE', startedAt: new Date() } })
}
```

**Key invariant:** Only one sprint per project can be in `ACTIVE` state at any time. This is enforced at the service layer via a pre-transition check, not a DB constraint, to return a user-friendly error rather than a constraint violation.

**Sprint completion side effects (atomic transaction):**
```
BEGIN TRANSACTION
  1. Set sprint.status = 'COMPLETED', sprint.completedAt = now()
  2. Set all tasks still IN ACTIVE sprint with status != DONE back to BACKLOG (sprintId = null)
  3. Snapshot velocity metrics into SprintMetrics table (see analytics section)
COMMIT
```

**Socket.IO emission after transition:**
```js
getIO().to(`project:${sprint.projectId}`).emit('sprint:started', { sprintId })
getIO().to(`project:${sprint.projectId}`).emit('sprint:completed', { sprintId })
```

### 3. Task-to-Sprint Assignment Flow

**Backlog → Sprint (sprint planning):**
```
BacklogPage drag → PATCH /api/sprints/:sprintId/tasks { taskIds: [...] }
  → service: verify sprint is in PLANNING or ACTIVE status
  → service: verify tasks belong to same project
  → prisma.task.updateMany({ where: { id: { in: taskIds } }, data: { sprintId, committedAt: now() } })
  → emit 'sprint:backlogChanged' to project room
```

**Sprint → Backlog (unplanning):**
```
PATCH /api/sprints/:sprintId/tasks/remove { taskIds: [...] }
  → service: verify sprint is in PLANNING status (cannot remove from ACTIVE)
  → prisma.task.updateMany({ data: { sprintId: null, committedAt: null } })
```

### 4. Quality Gate Enforcement Flow

**DONE transition gate:**
```
PATCH /api/tasks/:taskId/status { status: 'DONE' }
  → tasks.service.updateStatus()
    → fetch task with AC items and DoD template
    → if any AcceptanceCriteria.passed === false → throw { status: 422, message: '...' }
    → if any DodItem.completed === false → throw { status: 422, message: '...' }
    → proceed with status update
    → record task.completedAt = now()
```

**Client pre-check:** `DefinitionOfDone.jsx` renders a modal before the API call, giving the user a chance to complete DoD items. The server-side gate is the authoritative check.

### 5. Analytics Computation Flow

**On-demand computation (beta scale):**
```
GET /api/projects/:projectId/analytics/sprints/:sprintId
  → analytics.service.getSprintMetrics(sprintId, projectId)
    → Single Prisma query joining Sprint, Task (where sprintId matches), AcceptanceCriteria
    → Compute in JS:
        velocity = sum(task.storyPoints where status='DONE' and sprintId matches)
        committedPoints = sum(task.storyPoints where committedAt != null and sprintId matches)
        commitmentRate = velocity / committedPoints
        qualityPassRate = count(tasks with all AC passed on first review) / count(tasks with AC)
    → Return computed object; do NOT cache at beta scale
```

**Snapshotting at sprint completion:**
```
On sprint COMPLETED transition:
  → analytics.service.snapshotSprintMetrics(sprintId, tx)
    → compute above metrics inside the COMPLETED transaction
    → prisma.sprintMetric.createMany([{ sprintId, userId, velocity, commitmentRate, qualityPassRate }])
```
Snapshots mean the `GET /analytics` endpoint reads pre-computed rows for completed sprints; only the ACTIVE sprint needs live computation. This avoids expensive joins on historical data as sprint count grows.

**Cumulative (across sprints):**
```
GET /api/projects/:projectId/analytics/users/:userId
  → Read SprintMetric rows for userId across all completed sprints in project
  → Average velocity, commitmentRate, qualityPassRate in JS
  → Return time series array for chart rendering
```

### 6. Permission Check Flow (Scrum Roles)

**New role model:** Replace `ProjectRole` (OWNER/ADMIN/MEMBER/VIEWER) with Scrum roles at the project-member level:

```
ScrumRole enum: SCRUM_MASTER | PRODUCT_OWNER | DEVELOPER | VIEWER
```

**Migration strategy:** Add `scrumRole ScrumRole?` as nullable alongside existing `role ProjectRole`. Migrate data: OWNER → SCRUM_MASTER, ADMIN → PRODUCT_OWNER, MEMBER → DEVELOPER, VIEWER → VIEWER. Once all reads use `scrumRole`, remove old `role` column in a follow-up migration.

**Consolidated permission helper (`server/src/lib/permissions.js`):**
```js
export async function getProjectMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } }
  })
}

export function requireProjectMember(member) { /* throws 403 */ }
export function requireScrumMaster(member) { /* checks scrumRole === 'SCRUM_MASTER' */ }
export function requireProductOwner(member) { /* checks PRODUCT_OWNER or SCRUM_MASTER */ }
export function requireNotViewer(member) { /* throws 403 if VIEWER */ }

// Company-level equivalents
export async function getCompanyMember(companyId, userId) { ... }
export function requireCompanyMember(member) { ... }
export function requireCompanyAdmin(member) { ... }
```

All six existing service files import from this shared module, eliminating the copy-paste tech debt as a precondition to adding new modules.

---

## Schema Extensions (Prisma additions)

### New Models

```prisma
model Company {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  members  CompanyMember[]
  projects Project[]
  teams    Team[]
}

model CompanyMember {
  id        String      @id @default(cuid())
  companyId String
  userId    String
  role      CompanyRole @default(MEMBER)  // OWNER | ADMIN | MEMBER
  joinedAt  DateTime    @default(now())

  company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([companyId, userId])
}

model Team {
  id        String   @id @default(cuid())
  name      String
  companyId String
  createdAt DateTime @default(now())

  company Company      @relation(fields: [companyId], references: [id], onDelete: Cascade)
  members TeamMember[]
  projects TeamProject[]
}

model TeamMember {
  teamId String
  userId String

  team Team @relation(fields: [teamId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([teamId, userId])
}

model Sprint {
  id          String       @id @default(cuid())
  projectId   String
  name        String
  goal        String?
  status      SprintStatus @default(PLANNING)
  startDate   DateTime?
  endDate     DateTime?
  startedAt   DateTime?
  completedAt DateTime?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  project Project       @relation(fields: [projectId], references: [id], onDelete: Cascade)
  tasks   Task[]
  metrics SprintMetric[]

  @@index([projectId, status])
}

model AcceptanceCriteria {
  id          String   @id @default(cuid())
  taskId      String
  description String
  passed      Boolean  @default(false)
  order       Int      @default(0)
  createdAt   DateTime @default(now())

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([taskId])
}

model DodTemplate {
  id        String    @id @default(cuid())
  projectId String    @unique
  items     DodItem[]

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
}

model DodItem {
  id          String  @id @default(cuid())
  templateId  String
  description String
  order       Int     @default(0)

  template DodTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)
}

model TaskDodCompletion {
  taskId    String
  dodItemId String
  completed Boolean @default(false)

  task    Task    @relation(fields: [taskId], references: [id], onDelete: Cascade)
  dodItem DodItem @relation(fields: [dodItemId], references: [id], onDelete: Cascade)

  @@id([taskId, dodItemId])
}

model SprintMetric {
  id             String @id @default(cuid())
  sprintId       String
  userId         String
  velocity       Int    @default(0)   // story points completed
  committed      Int    @default(0)   // story points committed at sprint start
  qualityRate    Float  @default(0)   // 0.0-1.0
  commitmentRate Float  @default(0)   // 0.0-1.0
  createdAt      DateTime @default(now())

  sprint Sprint @relation(fields: [sprintId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([sprintId, userId])
  @@index([userId])
}
```

### Extensions to Existing Models

```prisma
// Task — add sprint linkage and story points
model Task {
  // ... existing fields ...
  sprintId     String?   // null = backlog
  storyPoints  Int?      // story point estimate
  committedAt  DateTime? // when task was added to a sprint
  completedAt  DateTime? // when status moved to DONE

  sprint Task? @relation(fields: [sprintId], references: [id])

  // New relations
  acceptanceCriteria AcceptanceCriteria[]
  dodCompletions     TaskDodCompletion[]

  @@index([projectId, sprintId])  // new index for sprint board queries
  @@index([projectId, status])    // existing, add explicitly
  @@index([assigneeId])           // for analytics queries
}

// Project — add company linkage
model Project {
  // ... existing fields ...
  companyId String?

  company Company? @relation(fields: [companyId], references: [id])
  sprint  Sprint[]
  dod     DodTemplate?

  @@index([companyId])
}

// ProjectMember — add Scrum role alongside existing role
model ProjectMember {
  // ... existing fields ...
  scrumRole ScrumRole? @default(DEVELOPER)  // added, nullable during migration
}
```

---

## Suggested Build Order

Dependencies flow from foundational to feature-specific. Each stage can only be built after the prior stage is stable.

### Stage 0 — Preconditions (no new features, pure refactor)
**What:** Extract shared permission helpers; fix VIEWER enforcement; add missing DB indexes.
**Why first:** Every new module will import from `permissions.js`. Building six new modules while the copy-pasted helpers still exist means the tech debt multiplies. This is a one-time clean-up that unblocks everything.

Files:
- Create `server/src/lib/permissions.js` with all guard functions
- Update all 6 existing service files to import from it
- Add `@@index` directives to `Task`, `ProjectMember`, `TimeLog` in schema

**Dependency:** None. Can be done in isolation.

### Stage 1 — Multi-Tenancy Foundation
**What:** Company model, CompanyMember, company-scoped Project linkage. Team model and TeamMember.
**Why second:** The Company entity is the top-level boundary. Until it exists, sprint and analytics data have no tenant context to scope to. Project must be linked to Company before sprints can be associated with tenanted projects.

Files:
- Prisma migration: add `Company`, `CompanyMember`, `Team`, `TeamMember`, extend `Project` with `companyId`
- `server/src/modules/companies/` — CRUD, invite member, list projects
- `server/src/modules/teams/` — CRUD, add/remove members
- `client/src/stores/useCompanyStore.js` + `client/src/api/companies.api.js`
- Update `ProjectsPage` to require company context (select company → see its projects)

**Dependency:** Stage 0 complete (permissions.js available).

### Stage 2 — Scrum Roles Migration
**What:** Replace `ProjectRole` with `ScrumRole` on `ProjectMember`; update permission guards.
**Why third:** Sprint management operations (start, complete) are gated behind `SCRUM_MASTER`/`PRODUCT_OWNER` checks. Those checks must exist before the sprint module can enforce them. Role migration must happen before any sprint or analytics code reads roles.

Files:
- Prisma migration: add `ScrumRole` enum, add `scrumRole` nullable field to `ProjectMember`
- Migration script: populate `scrumRole` from existing `role` values
- Update `permissions.js` with `requireScrumMaster`, `requireProductOwner`, `requireNotViewer`
- Update existing service files to use new role checks where appropriate

**Dependency:** Stage 1 complete (Company exists; ProjectMember scoping works).

### Stage 3 — Sprint Lifecycle
**What:** Sprint CRUD, state machine (PLANNING → ACTIVE → COMPLETED), task-to-sprint assignment, backlog ordering.
**Why fourth:** Core Scrum structure. Sprint cannot reference tasks until Task model has `sprintId`. Sprint metrics cannot be snapshotted until the Sprint model exists.

Files:
- Prisma migration: add `Sprint`, add `sprintId`/`storyPoints`/`committedAt`/`completedAt` to `Task`
- `server/src/modules/sprints/` — CRUD, start, complete (with transaction for side effects)
- `server/src/modules/backlog/` — ordered backlog query, reorder, move to sprint
- `client/src/stores/useSprintStore.js` + `client/src/api/sprints.api.js`
- `client/src/stores/useBacklogStore.js` + `client/src/api/backlog.api.js`
- `client/src/pages/BacklogPage.jsx` — backlog board with drag-prioritize
- `client/src/pages/SprintPage.jsx` — active sprint Kanban (reuse existing Kanban components)

**Dependency:** Stage 2 complete (Scrum roles exist to guard sprint transitions).

### Stage 4 — Quality Gates (AC + DoD)
**What:** Acceptance Criteria per task, DoD template per project, DONE gate enforcement.
**Why fifth:** Quality gates depend on the Task model being extended (Stage 3 adds `storyPoints` and `completedAt`, needed for AC to make sense). The DoD template is project-scoped and doesn't depend on Sprint, but having sprint context makes it meaningful.

Files:
- Prisma migration: add `AcceptanceCriteria`, `DodTemplate`, `DodItem`, `TaskDodCompletion`
- `server/src/modules/acceptance/` — CRUD for AC items, mark passed/failed
- `server/src/modules/dod/` — template CRUD per project, completion per task
- Update `tasks.service.updateStatus()` to enforce gate before DONE
- `client/src/components/task/AcceptanceCriteria.jsx`
- `client/src/components/task/DefinitionOfDone.jsx`

**Dependency:** Stage 3 complete (Sprint model and task sprint linkage exist).

### Stage 5 — Productivity Analytics
**What:** Velocity per developer, commitment rate, quality pass rate; dashboard.
**Why last:** Analytics reads from Sprint, Task, AcceptanceCriteria, and SprintMetric — all built in previous stages. On-demand computation for active sprint; snapshot reads for completed sprints.

Files:
- Prisma migration: add `SprintMetric`
- Update sprint completion service to snapshot metrics in transaction
- `server/src/modules/analytics/` — `getSprintMetrics`, `getUserCumulativeMetrics`
- `client/src/stores/useAnalyticsStore.js` + `client/src/api/analytics.api.js`
- `client/src/pages/AnalyticsPage.jsx` — charts and per-member table

**Dependency:** Stage 4 complete (quality pass rate reads AC pass/fail state).

### Stage 6 — Real-time Wiring
**What:** Socket.IO emits for sprint transitions, task mutations in sprint context, AC/DoD changes.
**Why last:** The Socket.IO infrastructure exists but emits nothing. Wiring emits after all features are built avoids the risk of emitting incomplete state. All rooms (`project:<id>`) already exist; add emits inside service functions.

Files:
- Add `getIO().to(...).emit(...)` calls in `sprints.service`, `tasks.service`, `acceptance.service`
- Wire client listeners in `useSprintStore`, `useTaskStore`, `useAcceptanceStore`

**Dependency:** Stages 3-5 complete (all server-side data mutations stable).

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Schema-per-tenant (separate database per company)
**What:** Create a separate PostgreSQL schema or database for each company.
**Why bad:** At beta scale with a single Railway PostgreSQL instance, schema-per-tenant adds migration complexity (must run migrations across all schemas), makes cross-company queries impossible, and Prisma does not natively support dynamic schema switching.
**Instead:** Row-level isolation — every Company-scoped table has a `companyId` column. All queries include `companyId` in the `where` clause, enforced at the service layer. This is sufficient for beta scale and the first several hundred tenants.

### Anti-Pattern 2: Storing analytics in task mutations (write-time aggregation)
**What:** Increment a `velocityCounter` on the sprint record every time a task is marked DONE.
**Why bad:** Counter drift is hard to detect and fix. Any batch update, rollback, or re-status creates an inconsistent count. The source of truth becomes ambiguous.
**Instead:** Compute from source data (task records with `storyPoints`, `status`, `sprintId`, `completedAt`) on-demand for active sprints. Snapshot at sprint completion in a single atomic transaction. Source data is always the authority.

### Anti-Pattern 3: Enforcing sprint state transitions with a DB constraint
**What:** Add a PostgreSQL `CHECK` constraint that enforces only one ACTIVE sprint per project.
**Why bad:** Constraint violations surface as opaque database errors (`P2002`/`P2003` from Prisma) with no user-friendly message. The service layer cannot add context or suggest remediation.
**Instead:** Service-layer pre-check with a meaningful error message before attempting the update. This matches the existing pattern for all other business rule enforcement in the codebase.

### Anti-Pattern 4: Adding companyId to the JWT payload
**What:** Include `companyId` in the access token so services can skip a company membership lookup.
**Why bad:** Users can belong to multiple companies. A single company in the token would lock the session to one tenant context. Token would need to be re-issued on company switch. Tokens would need invalidation if company membership changes.
**Instead:** Derive company context from the URL parameter (`/api/companies/:companyId/...`) and verify via `getCompanyMember(companyId, req.user.sub)` at the service layer — the same pattern used for project membership today.

### Anti-Pattern 5: Global middleware for tenant scoping
**What:** Add Express middleware that looks up `req.params.companyId` and attaches the company to `req.company`.
**Why bad:** Not all routes are company-scoped. Middleware runs before the route handler has a chance to decide if company context is relevant. Attaches DB data to the request object, creating implicit dependencies that are hard to trace.
**Instead:** Explicit service-layer call: `getCompanyMember(companyId, userId)` at the start of each company-scoped service function — matching the existing `getMember()` pattern for projects.

### Anti-Pattern 6: Computing quality pass rate from real-time AC state
**What:** Read current AC `passed` state every time the analytics endpoint is called.
**Why bad:** AC items can be modified after sprint completion, changing historical metrics retroactively. A developer could fail and re-pass AC items to game the quality score.
**Instead:** Record `firstReviewPassedAt` on the Task record when all AC are first marked passed. Quality pass rate is computed from `firstReviewPassedAt != null` at sprint snapshot time, not from current AC state.

---

## Scalability Considerations

| Concern | Beta (< 50 tenants) | Growth (50-500 tenants) | Scale (500+ tenants) |
|---------|---------------------|-------------------------|----------------------|
| Tenant isolation | Row-level `companyId` filter | Same — add composite indexes | Evaluate PostgreSQL RLS policies |
| Analytics queries | On-demand JS computation | Sprint snapshot table (already planned) | Materialized views or read replica |
| Sprint metric reads | Direct `SprintMetric` table reads | Same | Add Redis cache on hot analytics endpoints |
| Real-time | Single Railway instance, Socket.IO in-process | Same | Redis Pub/Sub adapter for multiple instances |
| Task ordering in backlog | In-memory `order` integer | Same | Fractional indexing (order as float) to avoid batch updates |

---

## Existing Architecture Constraints to Preserve

- **No shared code between workspaces:** Enum values continue to be mirrored in `client/src/constants/enums.js`. New enums (SprintStatus, ScrumRole) must be added there when added to the Prisma schema.
- **Service-layer authorization:** All new modules follow the pattern — membership check at the start of every exported service function. No route-level authorization.
- **Zod in controllers:** All new controller files define their own `validate()` helper and Zod schemas. No runtime validation on the client beyond what the server returns.
- **Optimistic UI:** Sprint board reuses the existing Kanban drag-and-drop infrastructure with `moveTask()` optimistic updates. Sprint-specific operations (start/complete) are not optimistic — they await confirmation before updating UI state.
- **Transaction scope:** Sprint state transitions (start, complete) use `prisma.$transaction()` for atomicity. Side effects (metric snapshot, task re-backlogging) are inside the same transaction.

---

## Sources

- Existing codebase: `server/prisma/schema.prisma`, `server/src/modules/*/`, `client/src/stores/`
- Existing architecture analysis: `.planning/codebase/ARCHITECTURE.md`
- Existing concerns: `.planning/codebase/CONCERNS.md`
- Project requirements: `.planning/PROJECT.md`
- Confidence: HIGH — all architectural patterns derived from existing codebase patterns + standard PostgreSQL/Prisma row-level multi-tenancy and state machine practices

*Architecture research: 2026-04-17*
