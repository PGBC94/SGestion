# Phase 2: Sprint Core - Pattern Map

**Mapped:** 2026-04-18
**Files analyzed:** 27
**Analogs found:** 25 / 27

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `server/prisma/schema.prisma` | config/schema | — | `server/prisma/schema.prisma` (self, extend) | exact |
| `server/src/lib/permissions.js` | middleware/utility | request-response | `server/src/lib/permissions.js` (self, extend) | exact |
| `server/src/lib/socket.js` | utility | event-driven | `server/src/lib/socket.js` (self, extend) | exact |
| `server/src/lib/enums.js` | config | — | `server/src/lib/enums.js` (self, extend) | exact |
| `client/src/constants/enums.js` | config | — | `client/src/constants/enums.js` (self, extend) | exact |
| `server/src/modules/sprints/sprints.routes.js` | route | request-response | `server/src/modules/tasks/tasks.routes.js` | exact |
| `server/src/modules/sprints/sprints.controller.js` | controller | request-response | `server/src/modules/tasks/tasks.controller.js` | exact |
| `server/src/modules/sprints/sprints.service.js` | service | CRUD + transaction | `server/src/modules/tasks/tasks.service.js` | exact |
| `server/src/modules/backlog/backlog.routes.js` | route | request-response | `server/src/modules/tasks/tasks.routes.js` | exact |
| `server/src/modules/backlog/backlog.controller.js` | controller | request-response | `server/src/modules/tasks/tasks.controller.js` | exact |
| `server/src/modules/backlog/backlog.service.js` | service | CRUD | `server/src/modules/tasks/tasks.service.js` | exact |
| `server/src/modules/projects/projects.service.js` | service | CRUD | `server/src/modules/projects/projects.service.js` (self, extend) | exact |
| `server/src/modules/projects/projects.routes.js` | route | request-response | `server/src/modules/projects/projects.routes.js` (self, extend) | exact |
| `server/src/modules/projects/projects.controller.js` | controller | request-response | `server/src/modules/projects/projects.controller.js` (self, extend) | exact |
| `server/src/modules/tasks/tasks.service.js` | service | CRUD | `server/src/modules/tasks/tasks.service.js` (self, extend) | exact |
| `server/src/app.js` | config | request-response | `server/src/app.js` (self, extend) | exact |
| `client/src/stores/useSprintStore.js` | store | request-response | `client/src/stores/useTaskStore.js` | exact |
| `client/src/stores/useBacklogStore.js` | store | request-response | `client/src/stores/useLabelStore.js` | exact |
| `client/src/api/sprints.api.js` | api-layer | request-response | `client/src/api/tasks.api.js` | exact |
| `client/src/api/backlog.api.js` | api-layer | request-response | `client/src/api/tasks.api.js` | exact |
| `client/src/pages/SprintPage.jsx` | page/component | request-response | `client/src/pages/BoardPage.jsx` | exact (repurpose) |
| `client/src/pages/BacklogPage.jsx` | page/component | event-driven (DnD) | `client/src/pages/BugsPage.jsx` | role-match |
| `client/src/pages/ProjectSettingsPage.jsx` | page/component | request-response | `client/src/pages/BugsPage.jsx` | role-match |
| `client/src/components/sprint/SprintHeader.jsx` | component | request-response | `client/src/components/kanban/TaskDetail.jsx` | partial |
| `client/src/components/layout/Sidebar.jsx` | component | — | `client/src/components/layout/Sidebar.jsx` (self, extend) | exact |
| `client/src/App.jsx` | config | — | `client/src/App.jsx` (self, extend) | exact |
| `server/tests/sprints.test.js` | test | — | `server/tests/permissions.test.js` | exact |
| `server/tests/backlog.test.js` | test | — | `server/tests/tenant-isolation.test.js` | exact |

---

## Pattern Assignments

### `server/prisma/schema.prisma` (config/schema, MODIFY)

**Analog:** `server/prisma/schema.prisma` — existing enum block and ProjectMember/Task model patterns

**Existing enum block pattern** (lines 10-63): each enum is a flat block using ALL_CAPS values. New enums `ScrumRole` and `SprintStatus` follow the same form.

**Existing model field pattern** (ProjectMember, lines 121-133): fields are `fieldName  Type  modifiers`. New `scrumRole ScrumRole?` goes after the existing `role` field. New Sprint model follows Project model structure (lines 97-119) for `id`, timestamps, relations.

**Existing FK relation pattern** (Task → Project, lines 151-152): `onDelete: Cascade` for owned children. Task → Sprint uses `onDelete: SetNull` (nullable FK, task survives sprint deletion).

**Compound index pattern** (lines 161-162):
```prisma
@@index([projectId, status])
```
Sprint model needs `@@index([projectId, status])`. Task model needs `@@index([projectId, sprintId])`.

**Critical raw SQL to append to Sprint migration** (cannot be in schema DSL — must be manually appended to the generated migration file):
```sql
CREATE UNIQUE INDEX one_active_sprint_per_project
  ON "Sprint" ("projectId")
  WHERE status = 'ACTIVE';
```

---

### `server/src/lib/permissions.js` (utility, MODIFY)

**Analog:** `server/src/lib/permissions.js` — existing guard pattern (lines 1-90)

**Existing guard shape** (lines 19-25 and 35-41): synchronous functions that check a field on `member`, throw `err.status = 403`, else return void:
```javascript
export function requireOwnerOrAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export function requireNotViewer(member) {
  if (!member || member.role === 'VIEWER') {
    const err = new Error('Los observadores no pueden realizar esta acción.')
    err.status = 403
    throw err
  }
}
```

**Stub bodies to implement** (lines 84-90 — replace throw with real logic):
```javascript
// Replace the stub at lines 84-90 with:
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

// Add new export (not yet stubbed):
export function requireScrumMaster(member) {
  if (!member || member.scrumRole !== 'SCRUM_MASTER') {
    const err = new Error('Se requiere rol de Scrum Master.')
    err.status = 403
    throw err
  }
}
```

---

### `server/src/lib/socket.js` (utility, MODIFY)

**Analog:** `server/src/lib/socket.js` — current file (lines 1-7)

**Current file** (complete, lines 1-7):
```javascript
let _io = null

export const setIO = (io) => {
  _io = io
}

export const getIO = () => _io
```

**New export to append** (append after line 7):
```javascript
export function emitToProject(projectId, event, data) {
  const io = getIO()
  if (!io) return
  io.to(`project:${projectId}`).emit(event, data)
}
```

Import pattern in service files: `import { emitToProject } from '../../lib/socket.js'`

**Critical constraint:** Call `emitToProject` AFTER `prisma.$transaction` resolves. Never emit inside the transaction callback.

---

### `server/src/lib/enums.js` (config, MODIFY)

**Analog:** `server/src/lib/enums.js` — existing enum object pattern (lines 1-25)

**Current pattern** (lines 5-11):
```javascript
export const TaskStatus = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
}
```

**New exports to append** (append after line 25):
```javascript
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
```

---

### `client/src/constants/enums.js` (config, MODIFY)

**Analog:** `client/src/constants/enums.js` — existing enum + label/color constant pattern (lines 1-91)

**Existing label map pattern** (lines 57-63):
```javascript
export const TASK_TYPE_LABELS = {
  [TaskType.FEATURE]: 'Feature',
  [TaskType.BUG]: 'Bug',
  [TaskType.TASK]: 'Tarea',
  [TaskType.IMPROVEMENT]: 'Mejora',
}
```

**Existing column array pattern** (lines 49-55):
```javascript
export const KANBAN_COLUMNS = [
  { key: TaskStatus.BACKLOG, label: 'Backlog' },
  { key: TaskStatus.TODO, label: 'Por hacer' },
  ...
]
```

**New exports to append** (append after line 91 — do NOT modify `KANBAN_COLUMNS`):
```javascript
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

### `server/src/modules/sprints/sprints.routes.js` (route, NEW)

**Analog:** `server/src/modules/tasks/tasks.routes.js` (lines 1-26)

**Imports pattern** (lines 1-4):
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as tasksController from './tasks.controller.js'
```

**Route structure pattern** (lines 6-26): `router.use(authenticate)` first, then named routes. Note the reorder-before-:id convention to avoid param collision:
```javascript
const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/sprints', sprintsController.getSprints)
router.post('/projects/:projectId/sprints', sprintsController.createSprint)
router.get('/sprints/:id', sprintsController.getSprint)
router.patch('/sprints/:id', sprintsController.updateSprint)
router.post('/sprints/:id/start', sprintsController.startSprint)
router.post('/sprints/:id/complete', sprintsController.completeSprint)

export default router
```

**app.js registration pattern** (line 62): `app.use('/api', sprintsRoutes)` — consistent with tasks/bugs/time-logs pattern.

---

### `server/src/modules/sprints/sprints.controller.js` (controller, NEW)

**Analog:** `server/src/modules/tasks/tasks.controller.js` (full file, lines 1-129)

**Imports pattern** (lines 1-2):
```javascript
import { z } from 'zod'
import * as tasksService from './tasks.service.js'
```

**Zod schema pattern** (lines 4-27): inline schema definitions using `z.object()`, enum values pulled from `server/src/lib/enums.js` constants. Use `.partial()` for update schemas:
```javascript
const createSprintSchema = z.object({
  name: z.string().min(1).max(255),
  goal: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
})
const updateSprintSchema = createSprintSchema.partial()
```

**validate() helper pattern** (lines 33-42 — copy verbatim into every new controller):
```javascript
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

**Handler pattern** (lines 44-50): every handler is `async (req, res, next)`, wraps service call in `try/catch`, passes errors to `next(err)`:
```javascript
export async function createSprint(req, res, next) {
  try {
    const data = validate(createSprintSchema, req.body)
    const sprint = await sprintsService.createSprint(req.params.projectId, req.user.sub, data)
    res.status(201).json(sprint)
  } catch (err) {
    next(err)
  }
}
```

**204 No Content pattern** (lines 82-87): used for mutations that return no body (lifecycle transitions can return the updated sprint as 200):
```javascript
export async function deleteTask(req, res, next) {
  try {
    await tasksService.deleteTask(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
```

---

### `server/src/modules/sprints/sprints.service.js` (service, NEW)

**Analog:** `server/src/modules/tasks/tasks.service.js` (full file, lines 1-241) + `server/src/modules/companies/companies.service.js` (lines 1-17 for transaction pattern)

**Imports pattern** (lines 1-8):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'
```

For sprints, additionally import new guards and emitter:
```javascript
import { requireScrumMasterOrAbove } from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'
```

**Guard-first pattern** (lines 18-23 of tasks.service.js — copy for every exported function):
```javascript
export async function createSprint(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)   // scrumRole-based guard

  // ... business logic
}
```

**Local not-found helper pattern** (lines 10-16 of tasks.service.js): define a file-local `requireSprint(sprint)` helper following the same shape as `requireTask`:
```javascript
function requireSprint(sprint) {
  if (!sprint) {
    const err = new Error('Sprint no encontrado.')
    err.status = 404
    throw err
  }
}
```

**prisma.$transaction pattern** (companies.service.js lines 8-17, and tasks.service.js lines 179-189): use for `startSprint` and `completeSprint`. The transaction callback receives `tx` — use `tx.model.operation()` for all writes inside:
```javascript
const result = await prisma.$transaction(async (tx) => {
  const completed = await tx.sprint.update({
    where: { id: sprintId },
    data: { status: 'COMPLETED', completedAt: new Date() },
  })
  await tx.task.updateMany({
    where: { sprintId, status: { not: 'DONE' } },
    data: { sprintId: null, committedAt: null },
  })
  // TODO (Phase 5): snapshotSprintMetrics(sprintId, tx) here
  return completed
})
emitToProject(projectId, 'sprint:completed', { sprintId })
```

**409 Conflict error pattern** (projects.service.js lines 127-131): reuse for "sprint already active" service-layer check:
```javascript
if (e.code === 'P2002') {
  const err = new Error('El usuario ya es miembro de este proyecto.')
  err.status = 409
  throw err
}
```

For sprint uniqueness violation, catch Prisma P2002 from the partial unique index and rethrow as 409.

---

### `server/src/modules/backlog/backlog.routes.js` (route, NEW)

**Analog:** `server/src/modules/tasks/tasks.routes.js` (lines 1-26)

Same Router + authenticate pattern. Routes are project-scoped:
```javascript
router.use(authenticate)
router.get('/projects/:projectId/backlog', backlogController.getBacklog)
router.patch('/projects/:projectId/backlog/reorder', backlogController.reorderBacklog)
router.patch('/projects/:projectId/backlog/:taskId/move-to-sprint', backlogController.moveToSprint)

export default router
```

Registration: `app.use('/api', backlogRoutes)` in `server/src/app.js`.

---

### `server/src/modules/backlog/backlog.controller.js` (controller, NEW)

**Analog:** `server/src/modules/tasks/tasks.controller.js` (lines 1-129)

Same validate helper (copy verbatim from lines 33-42). Same handler shape.

**Reorder schema pattern** (lines 21-27 of tasks.controller.js — adapt for backlog):
```javascript
const reorderSchema = z.array(
  z.object({
    id: z.string(),
    order: z.number().int().min(0),
  })
)
```

**Move-to-sprint schema** (new, no analog — simple):
```javascript
const moveToSprintSchema = z.object({
  sprintId: z.string().min(1),
})
```

---

### `server/src/modules/backlog/backlog.service.js` (service, NEW)

**Analog:** `server/src/modules/tasks/tasks.service.js` (lines 1-196 — getTasks and reorderTasks patterns)

**Guard-first with role variant** (copy guard-first from tasks.service.js lines 18-23, but use `requireProductOwner` for write operations and `requireProjectMember` for reads):
```javascript
export async function getBacklog(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)   // all roles can read

  return prisma.task.findMany({
    where: { projectId, sprintId: null },
    orderBy: { order: 'asc' },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      labels: { include: { label: true } },
    },
  })
}
```

**Bulk-reorder transaction pattern** (tasks.service.js lines 179-189):
```javascript
await prisma.$transaction(
  updates.map((u) =>
    prisma.task.update({
      where: { id: u.id },
      data: { order: u.order },
    })
  )
)
```

---

### `server/src/modules/projects/projects.service.js` (service, MODIFY)

**Analog:** `server/src/modules/projects/projects.service.js` — existing `addMember` function (lines 100-134)

**updateScrumRole follows addMember structure** (lines 100-134): load project → requireSameCompany → getProjectMember of caller → requireOwnerOrAdmin(caller) → operate on target member:
```javascript
export async function updateScrumRole(projectId, callerId, memberId, scrumRole) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, callerId)
  const caller = await getProjectMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  return prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId: memberId } },
    data: { scrumRole },
    include: {
      user: { select: { id: true, name: true, email: true, avatar: true } },
    },
  })
}
```

**Compound unique key pattern for projectMember** (used in addMember and removeMember — lines 158):
```javascript
where: { projectId_userId: { projectId, userId: targetUserId } }
```

---

### `server/src/modules/projects/projects.routes.js` (route, MODIFY)

**Analog:** `server/src/modules/projects/projects.routes.js` (lines 1-17)

**Existing member routes pattern** (lines 14-15 — follow same `/:id/members/...` sub-resource pattern):
```javascript
router.post('/:id/members', projectsController.addMember)
router.delete('/:id/members/:userId', projectsController.removeMember)
```

**New route to add:**
```javascript
router.patch('/:id/members/:memberId/scrum-role', projectsController.updateScrumRole)
```

---

### `server/src/modules/projects/projects.controller.js` (controller, MODIFY)

**Analog:** `server/src/modules/projects/projects.controller.js` — existing `addMember` handler (lines 79-86) + Zod schema pattern

**addMember schema pattern** (lines 16-19): enum validation via `z.enum([...])`:
```javascript
const addMemberSchema = z.object({
  email: z.string().email('Email inválido.'),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'], { message: 'Rol inválido.' }),
})
```

**New schema and handler to add**:
```javascript
const updateScrumRoleSchema = z.object({
  scrumRole: z.enum(['SCRUM_MASTER', 'PRODUCT_OWNER', 'DEVELOPER', 'VIEWER']),
})

export async function updateScrumRole(req, res, next) {
  try {
    const { scrumRole } = validate(updateScrumRoleSchema, req.body)
    const member = await projectsService.updateScrumRole(
      req.params.id,
      req.user.sub,
      req.params.memberId,
      scrumRole
    )
    res.json(member)
  } catch (err) {
    next(err)
  }
}
```

---

### `server/src/modules/tasks/tasks.service.js` (service, MODIFY)

**Analog:** `server/src/modules/tasks/tasks.service.js` — `updateTask` function (lines 105-126)

**storyPoints lock to insert into updateTask** (after loading task and guards, before prisma.task.update call):
```javascript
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

**Backlog filter for getTasks**: the existing `getTasks` `where` object (lines 25-35) already supports adding `sprintId` filter — pass `filters.sprintId` when provided; sprint view will send `sprintId=<activeSprintId>`.

---

### `server/src/app.js` (config, MODIFY)

**Analog:** `server/src/app.js` — existing route registration block (lines 1-16, 60-66)

**Import pattern** (lines 7-15 — add two new imports):
```javascript
import sprintsRoutes from './modules/sprints/sprints.routes.js'
import backlogRoutes from './modules/backlog/backlog.routes.js'
```

**Registration pattern** (lines 62-66 — append to the Phase 2 routes comment block):
```javascript
app.use('/api', sprintsRoutes)
app.use('/api', backlogRoutes)
```

---

### `client/src/stores/useSprintStore.js` (store, NEW)

**Analog:** `client/src/stores/useTaskStore.js` (full file, lines 1-107)

**create() shape** (lines 1-4): `import { create } from 'zustand'` + `const useSprintStore = create((set, get) => ({...}))`:
```javascript
import { create } from 'zustand'
import * as sprintsApi from '../api/sprints.api.js'

const useSprintStore = create((set, get) => ({
  sprintsByProject: {},
  activeSprint: null,
  ...
}))

export default useSprintStore
```

**projectId-keyed state pattern** (lines 26-28): store data keyed by projectId to support multi-project navigation without stale data:
```javascript
set((s) => ({ sprintsByProject: { ...s.sprintsByProject, [projectId]: sprints } }))
```

**setActiveSprint action** (no analog — new): simple setter used by `SprintHeader` after non-optimistic lifecycle transitions:
```javascript
setActiveSprint: (sprint) => set({ activeSprint: sprint }),
```

**Non-optimistic update pattern** — store only updates after server confirmation. No `moveTask`-style optimistic update for sprint start/complete. Contrast with `moveTask` at useTaskStore.js line 72.

---

### `client/src/stores/useBacklogStore.js` (store, NEW)

**Analog:** `client/src/stores/useLabelStore.js` (full file, lines 1-48) — simpler, projectId-keyed, no full-entity caching

**create() shape** (lines 1-5):
```javascript
import { create } from 'zustand'
import * as labelsApi from '../api/labels.api.js'

const useLabelStore = create((set) => ({
  labelsByProject: {},
  ...
}))
```

**Immutable update pattern** (lines 7-10): spread existing map, add/replace project key:
```javascript
set((s) => ({ labelsByProject: { ...s.labelsByProject, [projectId]: labels } }))
```

**In-place item update pattern** (lines 22-32): map over array, replace matching item by id:
```javascript
set((s) => ({
  labelsByProject: {
    ...s.labelsByProject,
    [projectId]: (s.labelsByProject[projectId] ?? []).map((l) =>
      l.id === id ? label : l
    ),
  },
}))
```

---

### `client/src/api/sprints.api.js` (api-layer, NEW)

**Analog:** `client/src/api/tasks.api.js` (full file, lines 1-25)

**Import and base pattern** (line 1): `import api from './axios.js'`

**GET with params pattern** (line 3): `api.get(url, { params }).then((r) => r.data)`

**POST pattern** (line 5): `api.post(url, data).then((r) => r.data)`

**PATCH pattern** (line 10): `api.patch(url, data).then((r) => r.data)`

**Action endpoint pattern** (lines 15-16 of tasks.api.js — adapt for lifecycle transitions):
```javascript
export const getSprints = (projectId) =>
  api.get(`/projects/${projectId}/sprints`).then((r) => r.data)

export const createSprint = (projectId, data) =>
  api.post(`/projects/${projectId}/sprints`, data).then((r) => r.data)

export const startSprint = (id) =>
  api.post(`/sprints/${id}/start`).then((r) => r.data)

export const completeSprint = (id) =>
  api.post(`/sprints/${id}/complete`).then((r) => r.data)
```

---

### `client/src/api/backlog.api.js` (api-layer, NEW)

**Analog:** `client/src/api/tasks.api.js` (lines 1-25) — same shape, different URL prefix

```javascript
export const getBacklog = (projectId) =>
  api.get(`/projects/${projectId}/backlog`).then((r) => r.data)

export const reorderBacklog = (projectId, updates) =>
  api.patch(`/projects/${projectId}/backlog/reorder`, updates).then((r) => r.data)

export const moveToSprint = (projectId, taskId, sprintId) =>
  api.patch(`/projects/${projectId}/backlog/${taskId}/move-to-sprint`, { sprintId }).then((r) => r.data)
```

---

### `client/src/pages/SprintPage.jsx` (page, MODIFY — repurpose BoardPage.jsx)

**Analog:** `client/src/pages/BoardPage.jsx` (full file, lines 1-46) — direct repurpose

**Current BoardPage structure** (lines 1-46): imports `KanbanBoard` + `TaskDetail`, loads project via `getProject`, calls `fetchTasks`. SprintPage keeps this skeleton and adds:
- `SprintHeader` component above the board
- Uses `SPRINT_KANBAN_COLUMNS` (not `KANBAN_COLUMNS`) passed as prop to `KanbanBoard` or filtered inside
- Conditional empty state when `activeSprint === null` (D-03)

**useEffect + store fetch pattern** (lines 15-23):
```javascript
useEffect(() => {
  getProject(id)
    .then(setCurrentProject)
    .catch(() => {})
}, [id, setCurrentProject])
```

**Empty state pattern** (no direct analog — use BugsPage empty state at line 76):
```jsx
{!activeSprint ? (
  <div className="text-center py-16 text-gray-600">
    No hay sprint activo.
    {isScrumMaster && <button>Crear Sprint</button>}
  </div>
) : (
  <KanbanBoard projectId={id} columns={SPRINT_KANBAN_COLUMNS} />
)}
```

---

### `client/src/pages/BacklogPage.jsx` (page, NEW)

**Analog:** `client/src/pages/BugsPage.jsx` (lines 1-134) — same page structure: useParams, useEffect load, filtered list render

**Page structure** (lines 1-20 of BugsPage.jsx):
```javascript
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

export default function BacklogPage() {
  const { id: projectId } = useParams()
  const [loading, setLoading] = useState(true)
  ...
  useEffect(() => {
    // fetch backlog
    .finally(() => setLoading(false))
  }, [projectId])
```

**Loading guard pattern** (BugsPage.jsx lines 28-30):
```javascript
if (loading) {
  return <div className="text-gray-400 text-sm">Cargando backlog...</div>
}
```

**DnD integration** — uses `@dnd-kit/sortable` `SortableContext` + `verticalListSortingStrategy`. Sensors setup copies KanbanBoard.jsx lines 35-38:
```javascript
const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
)
```

---

### `client/src/pages/ProjectSettingsPage.jsx` (page, NEW)

**Analog:** `client/src/pages/BugsPage.jsx` (lines 1-134) — page with header, filter/select controls, list render

**Page header pattern** (BugsPage.jsx lines 37-41):
```jsx
<div className="mb-6">
  <h2 className="text-xl font-bold text-white mb-1">Configuración</h2>
  <p className="text-gray-500 text-sm">Roles del equipo</p>
</div>
```

**Select dropdown pattern** (BugsPage.jsx lines 43-56): `bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white` — reuse for ScrumRole dropdown per member row.

**Members data source**: load from `currentProject?.members` (already fetched in useProjectStore); no new API call needed for the member list.

---

### `client/src/components/sprint/SprintHeader.jsx` (component, NEW)

**Analog:** No direct analog. Closest structural reference is `client/src/components/kanban/TaskDetail.jsx` for local loading/error state handling.

**Non-optimistic loading state pattern** (from RESEARCH.md Pattern 5):
```javascript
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

**Inline error display pattern** (D-13 — not toast): error shown as `<p className="text-red-400 text-sm mt-2">{error}</p>` inside the header, not via a toast utility.

**Disabled-during-load pattern** (convention throughout — no single source): `<button disabled={loading}>` + `{loading ? 'Cargando...' : 'Iniciar Sprint'}`.

---

### `client/src/components/layout/Sidebar.jsx` (component, MODIFY)

**Analog:** `client/src/components/layout/Sidebar.jsx` (full file, lines 1-84) — self-extend

**Current ProjectNav links array** (lines 11-15): three items using `{ to, label }` shape:
```javascript
{[
  { to: `/projects/${project.id}/board`, label: 'Tablero' },
  { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
  { to: `/projects/${project.id}/time`, label: 'Tiempo' },
].map(({ to, label }) => ...)}
```

**Replacement per D-05**: replace the array literal with:
```javascript
[
  { to: `/projects/${project.id}/board`, label: 'Sprint' },
  { to: `/projects/${project.id}/backlog`, label: 'Backlog' },
  { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
  { to: `/projects/${project.id}/time`, label: 'Tiempo' },
  { to: `/projects/${project.id}/settings`, label: 'Configuración' },
]
```

**NavLink className pattern** (lines 16-22 — keep unchanged): the `isActive` ternary CSS classes are reused verbatim.

---

### `client/src/App.jsx` (config, MODIFY)

**Analog:** `client/src/App.jsx` (full file, lines 1-40) — self-extend

**Import pattern** (lines 8-11): one import per page, named after the file:
```javascript
import BoardPage from './pages/BoardPage.jsx'
import BugsPage from './pages/BugsPage.jsx'
```

**Route declaration pattern** (lines 30-33): all project sub-routes use `path="/projects/:id/<name>"`:
```javascript
<Route path="/projects/:id/board" element={<BoardPage />} />
<Route path="/projects/:id/bugs" element={<BugsPage />} />
```

**New routes to add** (inside the `<Route element={<AppLayout />}>` block):
```jsx
<Route path="/projects/:id/backlog" element={<BacklogPage />} />
<Route path="/projects/:id/settings" element={<ProjectSettingsPage />} />
```

The existing `/projects/:id/board` route stays — BoardPage is renamed to SprintPage but the route path is unchanged per D-01.

---

### `server/tests/sprints.test.js` (test, NEW)

**Analog:** `server/tests/permissions.test.js` (full file, lines 1-72)

**Mock-first pattern** (lines 1-10): `vi.mock` declarations BEFORE imports — vitest hoists these:
```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    sprint: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { updateMany: vi.fn() },
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { requireScrumMasterOrAbove, requireProductOwner } from '../src/lib/permissions.js'
```

**Guard test pattern** (permissions.test.js lines 33-58): `describe` + `it` blocks, test both throw and no-throw paths, assert `err.status` value:
```javascript
describe('ROLE-01: requireScrumMasterOrAbove', () => {
  it('throws 403 when scrumRole is DEVELOPER', () => {
    const member = { scrumRole: 'DEVELOPER' }
    expect(() => requireScrumMasterOrAbove(member)).toThrow()
    try { requireScrumMasterOrAbove(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('does not throw when scrumRole is SCRUM_MASTER', () => {
    expect(() => requireScrumMasterOrAbove({ scrumRole: 'SCRUM_MASTER' })).not.toThrow()
  })
})
```

**Service-level mock test pattern** (tenant-isolation.test.js lines 17-36): mock return values then call service function, assert on rejection:
```javascript
beforeEach(() => vi.clearAllMocks())

it('returns 409 when starting a second sprint (SPRT-02 service check)', async () => {
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER' })
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'ACTIVE' })
  // ...
  await expect(startSprint('sprint-2', 'proj-1', 'user-1')).rejects.toMatchObject({ status: 409 })
})
```

---

### `server/tests/backlog.test.js` (test, NEW)

**Analog:** `server/tests/tenant-isolation.test.js` (full file, lines 1-66) — service-level mock tests

Same vi.mock-first, beforeEach clearAllMocks, rejects.toMatchObject pattern. Mock `prisma.task` with `findUnique`, `update`, and `updateMany`. Test BKLG-03: `moveToSprint` sets `committedAt` timestamp.

---

## Shared Patterns

### Guard-First Service Function
**Source:** `server/src/modules/tasks/tasks.service.js` lines 18-23
**Apply to:** All exported functions in `sprints.service.js`, `backlog.service.js`, and new `projects.service.updateScrumRole`
```javascript
const project = await prisma.project.findUnique({ where: { id: projectId } })
if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
await requireSameCompany(project, userId)
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
// then: role-specific guard
```

### Controller validate() Helper
**Source:** `server/src/modules/tasks/tasks.controller.js` lines 33-42
**Apply to:** All new controllers (`sprints.controller.js`, `backlog.controller.js`) and all new handlers in `projects.controller.js`
```javascript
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

### Global Error Handler (app.js)
**Source:** `server/src/app.js` lines 80-89
**Apply to:** All new services — errors thrown with `err.status` flow to this handler automatically via `next(err)` in controllers. No custom error middleware needed per module.
```javascript
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500
  const body = { error: message }
  if (err.details) body.details = err.details
  res.status(status).json(body)
})
```

### Prisma $transaction for Multi-Step Writes
**Source:** `server/src/modules/companies/companies.service.js` lines 8-17 + `server/src/modules/tasks/tasks.service.js` lines 179-189
**Apply to:** `sprints.service.startSprint`, `sprints.service.completeSprint`

### Zustand projectId-Keyed Store Shape
**Source:** `client/src/stores/useTaskStore.js` lines 4-14
**Apply to:** `useSprintStore.js`, `useBacklogStore.js`

### API Layer (axios thin wrappers)
**Source:** `client/src/api/tasks.api.js` lines 1-25
**Apply to:** `sprints.api.js`, `backlog.api.js`

### Test Mock-First Pattern
**Source:** `server/tests/permissions.test.js` lines 1-10 + `server/tests/tenant-isolation.test.js` lines 1-15
**Apply to:** `server/tests/sprints.test.js`, `server/tests/backlog.test.js`

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `client/src/components/sprint/SprintHeader.jsx` | component | request-response | No existing component with non-optimistic lifecycle controls + inline error state. Closest structural reference is TaskDetail.jsx for local state pattern only. |

---

## Metadata

**Analog search scope:** `server/src/modules/`, `server/src/lib/`, `server/tests/`, `client/src/stores/`, `client/src/api/`, `client/src/pages/`, `client/src/components/`, `client/src/constants/`, `server/prisma/`
**Files scanned:** 38
**Pattern extraction date:** 2026-04-18
