# Phase 2: Sprint Core — Research

**Researched:** 2026-04-18
**Domain:** Scrum sprint lifecycle, role-based permission extension, ordered backlog with drag-to-reorder, story points, Socket.IO event wiring
**Confidence:** HIGH — all findings verified against the live codebase; no external API research required

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** `BoardPage` is repurposed as `SprintPage`. Route `/projects/:id/board` becomes the sprint Kanban view.
- **D-02:** `BACKLOG` column retired from sprint Kanban. Sprint view shows: TODO, IN_PROGRESS, IN_REVIEW, DONE only.
- **D-03:** No active sprint → empty state. SCRUM_MASTER sees "Crear Sprint" CTA; non-SM sees read-only message.
- **D-04:** Backlog = tasks where `sprintId IS NULL`, no data migration needed.
- **D-05:** Sidebar links after Phase 2: Sprint, Backlog, Bugs, Tiempo — "Tablero" replaced by "Sprint", "Backlog" added.
- **D-07:** Scrum role assignment at `/projects/:id/settings`, Members tab.
- **D-08:** Only `ProjectRole.OWNER` and `ProjectRole.ADMIN` can assign Scrum roles (use existing `requireOwnerOrAdmin`).
- **D-09:** Default scrumRole from existing role: OWNER→SCRUM_MASTER, ADMIN→PRODUCT_OWNER, MEMBER→DEVELOPER, VIEWER→VIEWER.
- **D-10:** BacklogPage = vertical ordered list with `@dnd-kit/sortable`.
- **D-11:** "Add to sprint" per-card button/dropdown — not cross-page drag. Dropdown if multiple PLANNING sprints.
- **D-12:** All members read backlog; only PRODUCT_OWNER can drag-reorder or move to sprint (server-gated).
- **D-13:** Sprint lifecycle controls in `SprintHeader.jsx` — non-optimistic. Inline errors in header, not toast.
- **D-14:** `storyPoints` in TaskDetail drawer. Locked (server 422) when task's sprint is ACTIVE.

### Claude's Discretion

- Sprint create form layout and validation UX.
- Backlog task card information density.
- Sprint history / COMPLETED sprint list UI — not in Phase 2 scope.

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ROLE-01 | Project members have Scrum roles: SCRUM_MASTER, PRODUCT_OWNER, DEVELOPER | New `ScrumRole` enum + nullable `scrumRole` column on `ProjectMember` |
| ROLE-02 | Scrum Master can manage sprints and see all productivity metrics | `requireScrumMasterOrAbove` guard (stub exists in permissions.js) |
| ROLE-03 | Product Owner can manage backlog priority and approve AC | `requireProductOwner` guard (stub exists in permissions.js) |
| ROLE-04 | Developer can work tasks, log time, submit for AC review | No guard needed for read/update; `requireNotViewer` already enforced |
| ROLE-05 | Role-based permissions enforced server-side for all Scrum actions | All service functions call guard as first action (established pattern) |
| SPRT-01 | Scrum Master can create a sprint with name, goal, start/end date | `sprints.service.createSprint` + Zod schema validation |
| SPRT-02 | PLANNING → ACTIVE → COMPLETED; only one ACTIVE per project at a time | Partial unique index — MUST be in Sprint migration |
| SPRT-03 | SM can start (PLANNING→ACTIVE) and complete (ACTIVE→COMPLETED) a sprint | `startSprint` + `completeSprint` in service with `prisma.$transaction` |
| SPRT-04 | On completion, non-DONE tasks returned to backlog (sprintId → null) | Inside completion transaction: bulk update tasks |
| SPRT-05 | Tasks have story points field for capacity/velocity | `storyPoints Int?` on Task; locked server-side when sprint ACTIVE |
| BKLG-01 | Product Owner can view and manage ordered product backlog | GET `/api/backlog/:projectId` — tasks where `sprintId IS NULL` |
| BKLG-02 | Product Owner can drag tasks to reprioritize backlog order | `reorder` endpoint using existing `order` field on Task |
| BKLG-03 | Product Owner can move tasks from backlog into a sprint | `moveToSprint` endpoint sets `sprintId` + `committedAt` |
| BKLG-04 | Tasks not in any sprint appear in the backlog | Query filter `sprintId: null` — no new data needed |
</phase_requirements>

---

## Summary

Phase 2 extends a working Phase 1 foundation to deliver the full Scrum lifecycle. The research reveals a codebase that is well-prepared: `permissions.js` has stubs for `requireScrumMasterOrAbove` and `requireProductOwner` already exported, `@dnd-kit/sortable` is already installed and wired in `KanbanBoard.jsx`, Socket.IO rooms are live (but no service-layer emits exist yet), and the existing Zustand and API layer patterns are consistent and reusable. No new server or client packages are required.

The two hardest technical problems are (1) the Sprint partial unique index (must be in the migration — cannot be added later) and (2) the `completeSprint` transaction atomicity (non-DONE tasks returned to backlog inside the same `prisma.$transaction` that sets status to COMPLETED, with a placeholder comment for Phase 5 analytics snapshot). Both are architecture-level decisions that, if done wrong, require data intervention to fix.

The UI work is principally four components: `SprintPage.jsx` (repurpose of `BoardPage.jsx`), `SprintHeader.jsx` (new, non-optimistic lifecycle controls), `BacklogPage.jsx` (new, DnD list), and `ProjectSettingsPage.jsx` (new, Members tab). The `KANBAN_COLUMNS` constant must be forked or filtered so the sprint view excludes the BACKLOG status. The `tasks.service.js` must be extended to add `storyPoints` locking and the backlog filter.

**Primary recommendation:** Sequence database migrations first (two migrations: ScrumRole/scrumRole, then Sprint/Task extensions), then build server modules (sprints, backlog, settings endpoint), then wire client stores and pages in dependency order. The partial unique index is non-negotiable and must not be split from the Sprint migration.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| ScrumRole schema + migration | Database | — | Prisma schema is the authoritative source for enum definitions |
| Sprint state machine enforcement | API/Backend | Database (partial index) | Service-layer check for user-friendly error; DB index for atomicity |
| Backlog ordering | Database | API/Backend | `order` field on Task; server computes new order values |
| Story points lock | API/Backend | — | Server rejects writes when sprint ACTIVE; client UI mirrors lock state |
| Sprint lifecycle controls (start/complete) | API/Backend | — | Non-optimistic: client waits for server before updating state |
| Scrum role assignment | API/Backend | — | `requireOwnerOrAdmin` guard; server validates and persists |
| Drag-to-reorder backlog | Browser/Client | API/Backend | DnD is client interaction; server persists new `order` values |
| Socket.IO event broadcast | API/Backend | — | `emitToProject` wrapper in service layer after DB write |
| Sidebar nav update | Browser/Client | — | Pure static links; no server dependency |
| KANBAN_COLUMNS filter (no BACKLOG column) | Browser/Client | — | Client-side constant change; server data unchanged |

---

## Standard Stack

### Core (all already installed — no new packages)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `prisma` | ^6.0.0 | Schema migrations, ORM | [VERIFIED: server/package.json] — project standard |
| `@prisma/client` | ^6.0.0 | DB queries in services | [VERIFIED: server/package.json] |
| `zod` | ^3.24.1 | Controller input validation | [VERIFIED: server/package.json] — used in all existing controllers |
| `@dnd-kit/core` | ^6.3.1 | DnD context and sensors | [VERIFIED: client/package.json] — already wired in KanbanBoard.jsx |
| `@dnd-kit/sortable` | ^10.0.0 | Sortable list strategy | [VERIFIED: client/package.json] — `SortableContext` already in use |
| `@dnd-kit/utilities` | ^3.2.2 | DnD utility helpers | [VERIFIED: client/package.json] |
| `zustand` | ^5.0.12 | Client state management | [VERIFIED: client/package.json] — all stores use this |
| `socket.io` | ^4.8.1 | Server-side WebSocket | [VERIFIED: server/package.json] |
| `socket.io-client` | ^4.8.3 | Client-side WebSocket | [VERIFIED: client/package.json] |

**No new packages needed for Phase 2.** [VERIFIED: STATE.md key decisions — "Two new client packages only: recharts, date-fns" — both deferred to Phase 5]

### Supporting Patterns (existing, reuse as-is)

| Pattern | Location | Reuse in Phase 2 |
|---------|----------|-----------------|
| Module structure | `server/src/modules/<name>/{routes,controller,service}.js` | New `sprints/` and `backlog/` modules follow this exactly |
| Zod controller validation | `tasks.controller.js` — `validate()` helper | Copy pattern verbatim; use enum values from `server/src/lib/enums.js` |
| Guard-first service functions | `tasks.service.js` lines 18-23 | Every new service function: load project → `requireSameCompany` → `getProjectMember` → guard |
| `prisma.$transaction` for multi-step writes | `companies.service.js` — `createCompany` | Use for `startSprint` and `completeSprint` |
| Zustand store shape | `useTaskStore.js` | New `useSprintStore.js` and `useBacklogStore.js` follow same `create((set, get) => ({...}))` shape |
| API layer | `client/src/api/tasks.api.js` | New `sprints.api.js` and `backlog.api.js` use same `api.get/post/patch` pattern |
| `emitToProject` wrapper | Does NOT exist yet — must be created | Added to `server/src/lib/socket.js` in Phase 2 |

---

## Architecture Patterns

### System Architecture Diagram

```
HTTP Request
    |
    v
[Express Router]  (/api/sprints, /api/backlog, /api/projects/:id/members/:memberId/scrum-role)
    |
    v
[Controller]  — Zod validation — throws 422 on bad input
    |
    v
[Service]  — guard-first pattern:
    |         1. load project → requireSameCompany(project, userId)
    |         2. getProjectMember → requireProjectMember(member)
    |         3. requireScrumMasterOrAbove(member) / requireProductOwner(member) / requireOwnerOrAdmin(member)
    |         4. business logic
    |         5. prisma.$transaction (sprint state transitions)
    |         6. emitToProject(projectId, event, data)
    |
    v
[Prisma ORM]  — PostgreSQL
    |
    +--> Sprint table (partial unique index enforcement for ACTIVE constraint)
    +--> Task table (sprintId FK, storyPoints, committedAt, completedAt)
    +--> ProjectMember table (scrumRole nullable field)
    |
    v
[Socket.IO server]  — emits to project:${projectId} room
    |
    v
[Client subscribers]  — Zustand stores update on event receipt
```

### Recommended Project Structure (new files only)

```
server/src/
├── lib/
│   ├── permissions.js       # EXTEND: implement requireScrumMasterOrAbove, requireProductOwner bodies
│   ├── socket.js            # EXTEND: add emitToProject(projectId, event, data) export
│   └── enums.js             # EXTEND: add ScrumRole, SprintStatus
├── modules/
│   ├── sprints/
│   │   ├── sprints.routes.js
│   │   ├── sprints.controller.js
│   │   └── sprints.service.js
│   └── backlog/
│       ├── backlog.routes.js
│       ├── backlog.controller.js
│       └── backlog.service.js
└── prisma/
    └── migrations/          # Two new migration folders

client/src/
├── constants/
│   └── enums.js             # EXTEND: add ScrumRole, SprintStatus
├── stores/
│   ├── useSprintStore.js    # NEW
│   └── useBacklogStore.js   # NEW
├── api/
│   ├── sprints.api.js       # NEW
│   └── backlog.api.js       # NEW
└── pages/
    ├── SprintPage.jsx        # REPURPOSED from BoardPage.jsx
    ├── BacklogPage.jsx       # NEW
    └── ProjectSettingsPage.jsx  # NEW
components/
└── sprint/
    └── SprintHeader.jsx     # NEW
```

### Pattern 1: Guard-First Service Function

**What:** Every service function loads context, then calls the appropriate guard before any mutation.

**When to use:** Every exported function in sprints.service.js and backlog.service.js.

```javascript
// Source: server/src/modules/tasks/tasks.service.js (verified live pattern)
export async function createSprint(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)  // scrumRole-based guard (Phase 2 body)

  // ... business logic
}
```

### Pattern 2: Atomic Sprint Completion Transaction

**What:** Sprint completion must atomically: set status=COMPLETED, return non-DONE tasks to backlog, and leave a placeholder for Phase 5 analytics snapshot. All three operations inside one `prisma.$transaction`.

**When to use:** `sprints.service.completeSprint` only.

```javascript
// Source: CLAUDE.md constraints + STATE.md locked decisions
export async function completeSprint(sprintId, projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)

  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  if (!sprint || sprint.projectId !== projectId) { /* 404 */ }
  if (sprint.status !== 'ACTIVE') {
    const err = new Error('Solo se puede completar un sprint activo.')
    err.status = 409
    throw err
  }

  const result = await prisma.$transaction(async (tx) => {
    const completed = await tx.sprint.update({
      where: { id: sprintId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    })

    // Return non-DONE tasks to backlog
    await tx.task.updateMany({
      where: { sprintId, status: { not: 'DONE' } },
      data: { sprintId: null, committedAt: null },
    })

    // TODO (Phase 5): call snapshotSprintMetrics(sprintId, tx) here

    return completed
  })

  emitToProject(projectId, 'sprint:completed', { sprintId })
  return result
}
```

### Pattern 3: Partial Unique Index in Prisma Migration

**What:** The sprint partial unique index cannot be expressed in Prisma schema DSL. It must be created via raw SQL in the migration file.

**When to use:** The Sprint migration only. This is a one-time setup.

```sql
-- Source: CLAUDE.md SPRT-02 constraint + STATE.md locked decision
-- File: server/prisma/migrations/<timestamp>_add_sprint_model/migration.sql
-- (Prisma generates the CREATE TABLE; add this after it)

CREATE UNIQUE INDEX one_active_sprint_per_project
  ON "Sprint" ("projectId")
  WHERE status = 'ACTIVE';
```

To ensure Prisma does not drop this index on future `migrate dev` runs, mark it as a custom migration and do not use `--create-only` without reviewing the output. [ASSUMED — based on Prisma migration behavior; verify by running `prisma migrate dev` in dry-run mode to confirm the index survives]

### Pattern 4: emitToProject Wrapper

**What:** All Socket.IO emits go through a single wrapper so room names never diverge.

**When to use:** Every service function that writes sprint or task state.

```javascript
// Source: server/src/lib/socket.js (verified: getIO exists, wrapper does NOT yet exist)
// Add to server/src/lib/socket.js:

export function emitToProject(projectId, event, data) {
  const io = getIO()
  if (!io) return
  io.to(`project:${projectId}`).emit(event, data)
}
```

Import in service files: `import { emitToProject } from '../../lib/socket.js'`

### Pattern 5: Non-Optimistic Sprint Lifecycle (Client)

**What:** Sprint start/complete buttons enter a loading state and wait for server response before updating Zustand state.

**When to use:** `SprintHeader.jsx` only — this pattern should NOT replace the existing kanban optimistic drag pattern.

```javascript
// Source: 02-UI-SPEC.md D-13 interaction contract
const [loading, setLoading] = useState(false)
const [error, setError] = useState(null)

const handleStartSprint = async () => {
  setLoading(true)
  setError(null)
  try {
    const updated = await startSprint(sprint.id)
    useSprintStore.getState().setActiveSprint(updated)
  } catch (err) {
    setError(err.response?.data?.error ?? 'No se pudo iniciar el sprint. Intenta de nuevo.')
  } finally {
    setLoading(false)
  }
}
```

### Anti-Patterns to Avoid

- **Local getMember copies:** Every new service file must import from `permissions.js`. Never redefine `getMember` locally. [VERIFIED: grep confirms zero local definitions remaining after Phase 1]
- **Non-transactional sprint completion:** Do NOT update sprint status and return tasks to backlog in separate `prisma.update` calls. If one succeeds and the other fails, the data is corrupted.
- **Optimistic sprint transitions:** Do NOT apply `moveTask`-style optimistic update to sprint start/complete. These transitions have server-side error conditions (race condition, wrong state) that must be surfaced to the user.
- **Enum values inlined in controllers:** Use `server/src/lib/enums.js` constants in Zod schemas — never hardcode string literals like `'SCRUM_MASTER'` in multiple places.
- **emitToProject called before transaction commits:** Socket emit must come AFTER the `prisma.$transaction` resolves. Never emit inside the transaction callback.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Concurrent active sprint prevention | Application-level "check then set" | PostgreSQL partial unique index | Check-then-set is NOT atomic; two concurrent requests can both pass the check. DB constraint is the only safe backstop. |
| Backlog drag-to-reorder | Custom mouse/touch event handlers | `@dnd-kit/sortable` with `verticalListSortingStrategy` | Already installed and wired in `KanbanBoard.jsx`. `useSortable` hook handles all pointer/keyboard events. |
| Input validation in services | Manual `if (!data.name)` checks | Zod schemas in controller | Pattern already established. Services receive pre-validated data from controller. |
| Sprint state validation | Ad-hoc `if/else` chains | Explicit state transition checks + DB index | State machine logic belongs in service with clear error messages; DB enforces atomicity. |
| Socket room name construction | Inline string interpolation | `emitToProject()` wrapper | Room name fragmentation causes silent event delivery failures. One canonical wrapper. |

**Key insight:** The partial unique index is the single most important "don't hand-roll" item. A service-layer check is necessary for user-friendly error messages but is not sufficient for correctness — the index provides atomic enforcement that no service code can replicate.

---

## Common Pitfalls

### Pitfall 1: Partial Unique Index Split from Sprint Migration
**What goes wrong:** The Sprint migration creates the `Sprint` table but the partial unique index is not added in the same migration file. It is added later in a separate migration, or forgotten entirely.
**Why it happens:** Prisma's schema DSL cannot express partial unique indexes; developers write the Prisma model and forget the raw SQL step.
**How to avoid:** The migration file for the Sprint model must be manually edited to append the `CREATE UNIQUE INDEX one_active_sprint_per_project` SQL after the generated `CREATE TABLE "Sprint"` statement. Do this before running `prisma migrate dev`.
**Warning signs:** `prisma migrate status` shows Sprint migration applied but `\d "Sprint"` in psql shows no partial index on `projectId WHERE status = 'ACTIVE'`.

### Pitfall 2: ScrumRole Enum via ALTER TYPE (Irreversible)
**What goes wrong:** Instead of adding a separate `scrumRole ScrumRole?` column, a developer extends `ProjectRole` with new values via `ALTER TYPE ProjectRole ADD VALUE 'SCRUM_MASTER'`. This is irreversible in PostgreSQL — enum values cannot be removed.
**Why it happens:** It seems simpler to extend the existing enum.
**How to avoid:** Create a new `ScrumRole` enum in the Prisma schema. Add a nullable `scrumRole ScrumRole?` field to `ProjectMember`. The migration generates `ALTER TYPE` for the new ScrumRole enum, not the existing ProjectRole enum.
**Warning signs:** Prisma schema shows `role ProjectRole` with SCRUM_MASTER as a value.

### Pitfall 3: Story Points Not Locked on Active Sprint
**What goes wrong:** `updateTask` in `tasks.service.js` accepts `storyPoints` in the update payload even when the task's sprint is ACTIVE. The UI shows a disabled input but a direct API call succeeds.
**Why it happens:** The lock is implemented in the UI only, not server-side.
**How to avoid:** In `tasks.service.updateTask`, after loading the task, check if `data.storyPoints !== undefined` — if so, verify `task.sprintId` is null or the sprint is not ACTIVE. Throw 422 if locked.
**Warning signs:** `storyPoints` changes after sprint starts; point inflation becomes possible.

### Pitfall 4: completeSprint Tasks Not Returned Inside Transaction
**What goes wrong:** Sprint is set to COMPLETED, then in a separate call `updateMany` returns tasks to backlog. A server crash or timeout between the two leaves tasks permanently orphaned in a COMPLETED sprint.
**Why it happens:** Developer thinks of them as two separate operations.
**How to avoid:** Both the `sprint.update({ status: 'COMPLETED' })` and `task.updateMany({ sprintId: null })` must be inside the same `prisma.$transaction` callback.
**Warning signs:** Any implementation where `completeSprint` uses two separate `await prisma.` calls.

### Pitfall 5: Enum Drift Between Schema, Server, and Client
**What goes wrong:** `ScrumRole` and `SprintStatus` are added to Prisma schema and `server/src/lib/enums.js` but `client/src/constants/enums.js` is not updated in the same commit. Client renders unknown enum values or controller Zod schemas reject valid values.
**Why it happens:** Three separate files; easy to update two and miss the third.
**How to avoid:** The plan must explicitly include updating all three files in the same task. Add a checklist item to the verification step.
**Warning signs:** TypeScript/linting errors (if any), or client displaying raw enum strings instead of labels.

### Pitfall 6: KANBAN_COLUMNS Constant Used by Both BoardPage and SprintPage
**What goes wrong:** `KanbanBoard.jsx` imports `KANBAN_COLUMNS` from `enums.js` which includes BACKLOG. After `BoardPage` becomes `SprintPage`, the BACKLOG column still renders.
**Why it happens:** The constant is shared; neither file was modified.
**How to avoid:** In `SprintPage.jsx`, pass a filtered column list to `KanbanBoard` (or define `SPRINT_KANBAN_COLUMNS` without BACKLOG in `enums.js` and use it in SprintPage). Do not modify the original `KANBAN_COLUMNS` constant — it is still correct for historical reference.
**Warning signs:** SprintPage shows a BACKLOG column.

### Pitfall 7: requireScrumMasterOrAbove Stub Not Implemented
**What goes wrong:** `permissions.js` exports `requireScrumMasterOrAbove` and `requireProductOwner` as stubs that throw `'not yet implemented (Phase 2)'`. Phase 2 plan tasks call these but a task that forgets to implement the function bodies will cause all sprint endpoints to throw 500.
**Why it happens:** The stub exists, so developers might assume the body is already there.
**How to avoid:** The very first permissions.js task in Phase 2 must implement both function bodies using `member.scrumRole` field. Tests must verify the guards throw 403 for wrong roles.

---

## Code Examples

### Migration 1: ScrumRole Enum + scrumRole Column

```prisma
// Source: server/prisma/schema.prisma (current state verified 2026-04-18) + ROADMAP.md
// Add to schema.prisma:

enum ScrumRole {
  SCRUM_MASTER
  PRODUCT_OWNER
  DEVELOPER
  VIEWER
}

// Extend ProjectMember:
model ProjectMember {
  // ... existing fields ...
  scrumRole ScrumRole?  // nullable — populated by migration data seed
}
```

Migration SQL (auto-generated by Prisma, then manually verified):
```sql
-- Generated by prisma migrate dev
CREATE TYPE "ScrumRole" AS ENUM ('SCRUM_MASTER', 'PRODUCT_OWNER', 'DEVELOPER', 'VIEWER');
ALTER TABLE "ProjectMember" ADD COLUMN "scrumRole" "ScrumRole";

-- Manual data seeding: populate scrumRole from existing role
UPDATE "ProjectMember"
SET "scrumRole" = CASE
  WHEN role = 'OWNER'  THEN 'SCRUM_MASTER'::"ScrumRole"
  WHEN role = 'ADMIN'  THEN 'PRODUCT_OWNER'::"ScrumRole"
  WHEN role = 'MEMBER' THEN 'DEVELOPER'::"ScrumRole"
  WHEN role = 'VIEWER' THEN 'VIEWER'::"ScrumRole"
  ELSE 'DEVELOPER'::"ScrumRole"
END;
```

### Migration 2: Sprint Model + Task Extensions

```prisma
// Source: ROADMAP.md Phase 2 technical tasks + schema.prisma current state (verified)

enum SprintStatus {
  PLANNING
  ACTIVE
  COMPLETED
}

model Sprint {
  id        String       @id @default(cuid())
  projectId String
  name      String
  goal      String?
  startDate DateTime?
  endDate   DateTime?
  status    SprintStatus @default(PLANNING)
  createdAt DateTime     @default(now())
  updatedAt DateTime     @updatedAt

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  tasks   Task[]

  @@index([projectId, status])
}

// Extend Task model:
model Task {
  // ... existing fields ...
  sprintId    String?
  storyPoints Int?
  committedAt DateTime?
  completedAt DateTime?

  sprint Sprint? @relation(fields: [sprintId], references: [id], onDelete: SetNull)

  @@index([projectId, sprintId])
}
```

Additional raw SQL to append to the Sprint migration file (CRITICAL — cannot be added later):
```sql
-- SPRT-02: Prevents concurrent active sprints at the database level
CREATE UNIQUE INDEX one_active_sprint_per_project
  ON "Sprint" ("projectId")
  WHERE status = 'ACTIVE';
```

### Permissions.js Guard Implementations

```javascript
// Source: server/src/lib/permissions.js (current state verified) — implement stub bodies

export function requireScrumMasterOrAbove(member) {
  if (!member || (member.scrumRole !== 'SCRUM_MASTER' && member.scrumRole !== 'PRODUCT_OWNER')) {
    const err = new Error('Se requiere rol de Scrum Master o Product Owner.')
    err.status = 403
    throw err
  }
}

export function requireProductOwner(member) {
  if (!member || member.scrumRole !== 'PRODUCT_OWNER') {
    const err = new Error('Se requiere rol de Product Owner.')
    err.status = 403
    throw err
  }
}

// Also add (new, not stubbed):
export function requireScrumMaster(member) {
  if (!member || member.scrumRole !== 'SCRUM_MASTER') {
    const err = new Error('Se requiere rol de Scrum Master.')
    err.status = 403
    throw err
  }
}
```

### Backlog Query Pattern

```javascript
// Source: ROADMAP.md + CONTEXT.md D-04 (backlog = sprintId IS NULL)
export async function getBacklog(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { /* 404 */ }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)  // all roles can read backlog

  return prisma.task.findMany({
    where: { projectId, sprintId: null },
    orderBy: { order: 'asc' },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      labels: { include: { label: true } },
      sprint: { select: { id: true, name: true, status: true } },
    },
  })
}
```

### Story Points Locking in updateTask

```javascript
// Source: tasks.service.js (verified current state) — extend updateTask
// Add after guard checks, before the prisma.task.update call:
if (data.storyPoints !== undefined) {
  if (task.sprintId) {
    const sprint = await prisma.sprint.findUnique({
      where: { id: task.sprintId },
      select: { status: true },
    })
    if (sprint?.status === 'ACTIVE') {
      const err = new Error('Los puntos de historia no se pueden modificar durante un sprint activo.')
      err.status = 422
      throw err
    }
  }
}
```

### Scrum Role Assignment Endpoint

```javascript
// Route: PATCH /api/projects/:projectId/members/:memberId/scrum-role
// Controller + service pattern (in projects module or new settings module)
export async function updateScrumRole(projectId, callerId, memberId, scrumRole) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { /* 404 */ }
  await requireSameCompany(project, callerId)
  const caller = await getProjectMember(projectId, callerId)
  requireOwnerOrAdmin(caller)  // D-08: only OWNER/ADMIN can assign roles

  return prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId: memberId } },
    data: { scrumRole },
  })
}
```

### Enum Extensions (both files, same commit)

```javascript
// Source: server/src/lib/enums.js + client/src/constants/enums.js (verified current state)

// Add to both files:
export const ScrumRole = {
  SCRUM_MASTER: 'SCRUM_MASTER',
  PRODUCT_OWNER: 'PRODUCT_OWNER',
  DEVELOPER: 'DEVELOPER',
  VIEWER: 'VIEWER',
}

export const SprintStatus = {
  PLANNING: 'PLANNING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
}

// Add to client/src/constants/enums.js only:
export const SPRINT_KANBAN_COLUMNS = [
  { key: TaskStatus.TODO, label: 'Por hacer' },
  { key: TaskStatus.IN_PROGRESS, label: 'En progreso' },
  { key: TaskStatus.IN_REVIEW, label: 'En revisión' },
  { key: TaskStatus.DONE, label: 'Completado' },
]

export const SCRUM_ROLE_LABELS = {
  [ScrumRole.SCRUM_MASTER]: 'Scrum Master',
  [ScrumRole.PRODUCT_OWNER]: 'Product Owner',
  [ScrumRole.DEVELOPER]: 'Developer',
  [ScrumRole.VIEWER]: 'Viewer',
}

export const SPRINT_STATUS_LABELS = {
  [SprintStatus.PLANNING]: 'Planificación',
  [SprintStatus.ACTIVE]: 'Activo',
  [SprintStatus.COMPLETED]: 'Completado',
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Copy-pasted `getMember` in each service | Consolidated `permissions.js` | Phase 1 (2026-04-18) | All new guards go in permissions.js only |
| No Socket.IO emits in service layer | `emitToProject()` wrapper | Phase 2 (this phase) | Establishes emit pattern for Phases 3-5 |
| BoardPage shows BACKLOG column | SprintPage without BACKLOG column | Phase 2 (this phase) | BACKLOG tasks live only in BacklogPage |
| ProjectMember has `role` only | ProjectMember has `role` + `scrumRole` | Phase 2 (this phase) | Two-layer role system: ProjectRole for access, ScrumRole for Scrum ceremony |

**Not deprecated:** `KANBAN_COLUMNS` constant remains valid — it is still correct for reference. `SPRINT_KANBAN_COLUMNS` is a new constant, not a replacement.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Prisma `migrate dev` will not drop the manually-added partial unique index on subsequent migrations | Pitfall 1, Pattern 3 | Index could be dropped silently; sprint race condition re-emerges. Verify by inspecting next migration's generated SQL before applying. |
| A2 | `onDelete: SetNull` on the `Task.sprintId` FK is the correct behavior when a Sprint is deleted | Migration 2 code example | If `onDelete: Cascade` were used instead, deleting a sprint would delete all its tasks — catastrophic. SetNull is correct for backlog return, but verify against requirements. |
| A3 | The `requireScrumMasterOrAbove` stub in permissions.js checks `scrumRole`, not the legacy `role` field | Guard implementation | If it checked `role` instead of `scrumRole`, OWNER/ADMIN would accidentally be blocked from sprint operations when their scrumRole isn't set. Implementation must check `member.scrumRole`. |

**If this table is empty:** All claims in this research were verified or cited — no user confirmation needed.

---

## Open Questions

1. **`onDelete` behavior for Sprint → Task FK**
   - What we know: when a sprint is deleted, tasks should return to backlog (sprintId → null), not be deleted.
   - What's unclear: `onDelete: SetNull` achieves this automatically at DB level, but ROADMAP.md does not explicitly specify delete behavior for sprints.
   - Recommendation: Use `onDelete: SetNull` on `Task.sprintId` FK. Treat as resolved unless user specifies otherwise.

2. **scrumRole assignment for the Scrum Role endpoint — which module owns it?**
   - What we know: The endpoint is `PATCH /api/projects/:projectId/members/:memberId/scrum-role`. It could live in the `projects` module (since ProjectMember is a project concept) or a new `settings` module.
   - Recommendation: Add it to the existing `projects` module to avoid a new module just for one endpoint. Route file is already registered at `/api/projects`.

3. **backlogOrder field — does Task need a dedicated `backlogOrder` field, or reuse `order`?**
   - What we know: `Task.order Int @default(0)` is currently used for Kanban column ordering within a status. When tasks are in the backlog (sprintId IS NULL), reordering uses this same `order` field.
   - Recommendation: Reuse the existing `order` field for backlog ordering. The ordering is per-status within a project; backlog (sprintId=null) tasks have their own `order` sequence separate from sprint tasks. No schema change needed.

---

## Environment Availability

Step 2.6: All dependencies are pre-installed. No external tool checks needed.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| PostgreSQL (via Railway) | Sprint partial unique index | ✓ | Railway-managed (PostgreSQL 15+) | — |
| `prisma` CLI | Migrations | ✓ | ^6.0.0 (verified server/package.json) | — |
| `@dnd-kit/sortable` | BacklogPage drag-to-reorder | ✓ | ^10.0.0 (verified client/package.json) | — |
| `socket.io` | Sprint event broadcast | ✓ | ^4.8.1 (verified server/package.json) | — |
| `vitest` | Server unit tests | ✓ | ^4.1.4 (verified: tests pass) | — |

**Missing dependencies with no fallback:** None.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest ^4.1.4 |
| Config file | none — uses package.json `"test": "vitest run"` |
| Quick run command | `cd server && npm test` |
| Full suite command | `cd server && npm test -- --reporter=verbose` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ROLE-01 | `requireScrumMasterOrAbove` throws 403 for DEVELOPER role | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| ROLE-02 | `requireScrumMasterOrAbove` allows SCRUM_MASTER | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| ROLE-03 | `requireProductOwner` allows PRODUCT_OWNER, rejects others | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| ROLE-05 | Sprint endpoints return 403 for DEVELOPER attempting start/complete | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| SPRT-02 | Starting second sprint returns 409 (service-layer check) | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| SPRT-04 | completeSprint sets non-DONE task sprintId to null | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| SPRT-05 | updateTask returns 422 when storyPoints sent for ACTIVE sprint task | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ Wave 0 |
| BKLG-03 | moveToSprint sets committedAt timestamp | unit | `cd server && npm test -- tests/backlog.test.js` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `cd server && npm test`
- **Per wave merge:** `cd server && npm test -- --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd-verify-phase`

### Wave 0 Gaps

- [ ] `server/tests/sprints.test.js` — covers ROLE-01, ROLE-02, ROLE-03, ROLE-05, SPRT-02, SPRT-04, SPRT-05
- [ ] `server/tests/backlog.test.js` — covers BKLG-03 (`committedAt` set on moveToSprint)
- [ ] Mock pattern: follow `server/tests/tenant-isolation.test.js` — `vi.mock('../src/lib/prisma.js', ...)` for unit tests

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Auth already implemented in Phase 1 |
| V3 Session Management | no | Token rotation implemented in Phase 1 |
| V4 Access Control | **yes** | `requireScrumMasterOrAbove`, `requireProductOwner`, `requireOwnerOrAdmin` from `permissions.js` |
| V5 Input Validation | **yes** | Zod schemas in all controllers (existing pattern) |
| V6 Cryptography | no | No new cryptographic operations |

### Known Threat Patterns for This Phase

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| DEVELOPER calling sprint start/complete endpoints | Elevation of Privilege | `requireScrumMasterOrAbove(member)` as first service action |
| Concurrent sprint activation race condition | Tampering | PostgreSQL partial unique index (atomic at DB level) |
| Story point inflation after sprint starts | Tampering | Service-layer 422 rejection when `task.sprint.status === 'ACTIVE'` |
| Cross-project backlog access | Information Disclosure | `requireSameCompany` + `requireProjectMember` in every backlog service function |
| Cost data exposure (future — Phase 4) | Information Disclosure | Not in scope for Phase 2; scrumRole field established here enables enforcement in Phase 4 |

---

## Sources

### Primary (HIGH confidence)

- `server/prisma/schema.prisma` — verified current schema state (no Sprint model, no ScrumRole, no scrumRole field)
- `server/src/lib/permissions.js` — verified guard stubs for requireScrumMasterOrAbove and requireProductOwner
- `client/package.json` — verified @dnd-kit/core ^6.3.1, @dnd-kit/sortable ^10.0.0, zustand ^5.0.12
- `server/package.json` — verified zod ^3.24.1, socket.io ^4.8.1, vitest ^4.1.4
- `server/src/lib/socket.js` — verified emitToProject wrapper does NOT exist yet
- `server/src/lib/enums.js` + `client/src/constants/enums.js` — verified current enum state (no ScrumRole, no SprintStatus)
- `client/src/components/kanban/KanbanBoard.jsx` — verified DnD context setup and sensors pattern
- `client/src/pages/BoardPage.jsx` — verified current structure for repurposing
- `client/src/components/layout/Sidebar.jsx` — verified current nav links [Tablero, Bugs, Tiempo]
- `client/src/App.jsx` — verified current routes (no /backlog, no /settings routes)
- `server/src/modules/tasks/tasks.service.js` — verified guard-first pattern, updateTask signature, storyPoints not yet present
- `server/src/app.js` — verified registration point for new route modules
- `.planning/phases/02-sprint-core/02-UI-SPEC.md` — approved UI design contract
- `.planning/phases/02-sprint-core/02-CONTEXT.md` — locked decisions
- `server/tests/` — verified vitest infrastructure running (24/24 tests pass)

### Secondary (MEDIUM confidence)

- `.planning/ROADMAP.md` Phase 2 — technical task breakdown and success criteria
- `.planning/research/PITFALLS.md` — Phase 2 specific pitfalls (verified against codebase)
- `.planning/STATE.md` — locked key decisions

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified against package.json
- Architecture: HIGH — patterns verified against live code, not assumed
- Pitfalls: HIGH — traced to specific lines in service files
- Migration approach: HIGH for general structure; ASSUMED for Prisma behavior on partial index survival (A1)

**Research date:** 2026-04-18
**Valid until:** 2026-05-18 (stable dependencies, internal codebase — 30-day window)
